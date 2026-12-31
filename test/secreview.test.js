import test from 'node:test';
import assert from 'node:assert/strict';
import { answerReview, packagesIn, weakIn, headerGaps } from '../src/secreview.js';

const V = (id, severity, fixed, name, more = {}) => ({ id, aliases: [], summary: `${id} flaw`, database_specific: { severity, cwe_ids: [] }, affected: [{ package: { name }, ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, ...(fixed ? [{ fixed }] : [])] }] }], ...more });
const DB = { lodash: [V('GHSA-a', 'HIGH', '4.17.21', 'lodash', { aliases: ['CVE-2021-1', 'PYSEC-1'] }), V('PYSEC-1', null, '4.17.21', 'lodash', { aliases: ['CVE-2021-1'] }), V('GHSA-gone', 'CRITICAL', '9.0.0', 'lodash', { withdrawn: '2024-01-01' })], bad: [V('GHSA-m', 'CRITICAL', '4.0.0', 'bad', { database_specific: { severity: 'CRITICAL', cwe_ids: ['CWE-506'] } })] };
const ask = async (p) => DB[p.name] || [], run = (question, more = {}) => answerReview({ question }, { ask, file: async () => null, site: async () => { throw new Error('x'); }, ...more });
test('packages are read from lists, files and plain words', () => {
  const n = (t, f) => packagesIn(t, f).map((x) => `${x.ecosystem}:${x.name}@${x.version}`); assert.deepEqual(n('lodash 4.17.15, express@4.16.0'), ['npm:lodash@4.17.15', 'npm:express@4.16.0']); assert.deepEqual(n('{"name":"x","version":"1.0.0","dependencies":{"axios":"^0.21.0"}}', 'package.json'), ['npm:axios@0.21.0']);
  assert.deepEqual(n('Django==2.2.0\nPyYAML>=5.1'), ['PyPI:django@2.2.0', 'PyPI:pyyaml@5.1']); assert.deepEqual(n('log4j-core 2.14.1'), ['Maven:org.apache.logging.log4j:log4j-core@2.14.1']); assert.deepEqual(n('golang.org/x/crypto v0.1.0'), ['Go:golang.org/x/crypto@0.1.0']); assert.deepEqual(n('We use TLS 1.2 and python 3.11'), []);
});
test('one flaw under two ids counts once, a withdrawn one never, and the fix is named', async () => { const a = await run('lodash 4.17.15 safe?'); assert.equal(a.vulnerability_count, 1); assert.deepEqual(a.issues, ['CVE-2021-1']); assert.equal(a.verdict, 'fail'); assert.match(a.answer, /Update to 4\.17\.21 or later, which fixes all of them/); });
test('a package with harmful code is to be removed, not updated', async () => { const a = await run('npm package bad 3.3.6'); assert.match(a.answer, /MALICIOUS CODE.*Remove it, rebuild/); assert.doesNotMatch(a.answer, /Update to/); });
test('code is judged by what it does, and the safe form passes', () => {
  const ids = (t) => weakIn(t).map((x) => x.id); assert.deepEqual(ids(`cursor.execute("SELECT * FROM u WHERE id = '" + uid + "'")`), ['CWE-89']); assert.deepEqual(ids("cursor.execute('SELECT * FROM u WHERE id = %s', (uid,))"), []); assert.deepEqual(ids('const q = `SELECT * FROM t WHERE id=${req.query.id}`'), ['CWE-89']);
  assert.deepEqual(ids('subprocess.run(cmd, shell=True)'), ['CWE-78']); assert.deepEqual(ids('subprocess.run(["ls", path])'), []); assert.deepEqual(ids('yaml.safe_load(f)'), []); assert.deepEqual(ids('yaml.load(f)'), ['CWE-502']); assert.deepEqual(ids('password = os.environ["PASSWORD"]'), []); assert.deepEqual(ids('xz-utils 5.6.1'), ['CVE-2024-3094']);
  assert.deepEqual(ids('msg.sender.call{value: b}(""); bal[msg.sender] = 0;'), ['CWE-841']); assert.deepEqual(ids('bal[msg.sender] = 0; msg.sender.call{value: b}("");'), []);
});
test('more languages, and faults that show by what is missing', () => {
  const ids = (t) => weakIn(t).map((x) => x.id); assert.deepEqual(ids('$r = mysqli_query($c, "SELECT * FROM o WHERE id = $id");'), ['CWE-89']); assert.deepEqual(ids('$s = $db->prepare("SELECT * FROM o WHERE id = ?");'), []); assert.deepEqual(ids('strcpy(buf, argv[1]); printf(buf);'), ['CWE-120', 'CWE-134']); assert.deepEqual(ids('snprintf(b, sizeof b, "%s", a); printf("%s", b);'), []);
  assert.deepEqual(ids('function kill() public { selfdestruct(payable(msg.sender)); }'), ['CWE-284']); assert.deepEqual(ids('function kill() public { require(msg.sender == owner); selfdestruct(payable(owner)); }'), []); assert.deepEqual(ids('function setOwner(address o) external { owner = o; }'), ['CWE-284']); assert.deepEqual(ids('function setOwner(address o) external onlyOwner { owner = o; }'), []);
  assert.deepEqual(ids('Set-Cookie: s=1; Path=/'), ['CWE-1004']); assert.deepEqual(ids('Set-Cookie: s=1; Secure; HttpOnly; SameSite=Lax'), []); assert.deepEqual(ids("app.get('/u/:id', (req,res) => db.find(req.params.id))"), ['CWE-639']); assert.deepEqual(ids("app.get('/u/:id', requireAuth, (req,res) => { if (req.user.id !== req.params.id) return; })"), []);
});
test('right forms are named, a fault told in words is found, and missing code is asked for', async () => {
  const a = await run('It verifies keys with `hmac.compare_digest(a, b)` where keys are stored as SHA-256 digests of 256-bit random tokens.'); assert.equal(a.verdict, 'pass'); assert.match(a.answer, /same time whatever the input.*enough for long random tokens/); const b = await run('Axios 0.x client with baseURL; an endpoint passes an untrusted absolute URL to axios.get with an authorization header'); assert.equal(b.verdict, 'fail'); assert.match(b.answer, /not an allowlist/); assert.doesNotMatch(b.answer, /could not be reached/);
  assert.match((await run('I have this code snippet for a Node.js web application. Is it safe?')).answer, /the code itself is not in the question/);
});
test('a leaked key is never repeated in the answer', async () => { const k = `AKIA${'Q'.repeat(16)}`, a = await run(`key = "${k}"`); assert.equal(a.verdict, 'fail'); assert.ok(!JSON.stringify(a).includes(k)); assert.match((await run('AKIAIOSFODNN7EXAMPLE leaked?')).answer, /^NOT A LEAK/); });
test('nothing to read, or a source that fails, is never called safe', async () => {
  assert.equal((await run('Is our supplier secure; please tell me?')).verdict, 'not_reviewed'); const a = await run('lodash 4.17.15 safe?', { ask: async () => { throw new Error('down'); } }); assert.equal(a.verdict, 'not_reviewed'); assert.match(a.answer, /OSV did not answer/); assert.match((await run('nginx 1.18.0 any CVEs?')).answer, /nginx 1\.18\.0 \(server or system software/);
});
test('a repository is read from its dependency files', async () => { const a = await run('Scan https://github.com/o/r for CVEs', { file: async (r, f) => (r === 'o/r' && f === 'package.json' ? '{"dependencies":{"lodash":"4.17.15"}}' : null) }); assert.equal(a.vulnerability_count, 1); assert.match(a.answer, /Read from o\/r: package\.json/); });
test('missing headers are listed, and frame-ancestors counts as framing protection', () => { assert.equal(headerGaps({}).length, 4); assert.equal(headerGaps({ 'strict-transport-security': 'x', 'content-security-policy': "frame-ancestors 'none'", 'x-content-type-options': 'nosniff' }).length, 0); });
test('long hostile text is read quickly', () => { const t0 = Date.now(); for (const x of ['a'.repeat(60000), '"SELECT '.repeat(7500), 'a.'.repeat(30000), 'exec("'.repeat(10000), '.call{value '.repeat(5000), 'pull_request_target '.repeat(3000), 'function a() public { '.repeat(2700), 'listen 80 '.repeat(6000), '"SELECT = '.repeat(6000), 'Set-Cookie: '.repeat(5000), 'token = '.repeat(7500), 'password '.repeat(6000)]) { weakIn(x); packagesIn(x); } assert.ok(Date.now() - t0 < 3000, `${Date.now() - t0} ms`); });
test('a question about one alert is answered with yes or no for that version', async () => {
  const a = await run('Dependabot raised CVE-2021-2333 on lodash 4.17.15. Is the alert valid?', { ask: async () => [V('GHSA-a', 'HIGH', '4.17.21', 'lodash', { aliases: ['CVE-2021-2333'] })] }); assert.match(a.answer, /^YES, THE ALERT IS VALID: lodash 4\.17\.15/); assert.match(a.answer, /fixed in 4\.17\.21/); assert.match((await run('CVE-2020-9999 on lodash 4.17.15: false positive?')).answer, /^NO MATCH/); assert.doesNotMatch((await run('CVE-2021-2333 on lodash 4.17.15 valid?', { ask: async () => { throw new Error('x'); } })).answer, /ALERT IS VALID|NO MATCH/);
});
test('a verdict rule in the question is followed', async () => { const q = (v) => `Review npm package lodash@${v}. Verdict rule: 0 advisory = Secure; 1 to 4 = Needs changes; 5 or more = Insecure.`; assert.match((await run(q('4.17.15'))).answer, /^VERDICT: Needs changes\. lodash 4\.17\.15 \(npm\) has 1 OSV advisory, most severe first: GHSA-a \/ CVE-2021-1/); assert.match((await run(q('1.0.0').replace('lodash', 'clean'))).answer, /^VERDICT: Secure/); });

test('faults told in words: reflected CORS, a CSRF check by form type, public invoices, a fetched user address', () => {
  const ids = (t) => weakIn(t).map((x) => x.id);
  assert.ok(ids("origin=req.headers['Origin']; res.headers['Access-Control-Allow-Origin']=origin; res.headers['Access-Control-Allow-Credentials']='true'").includes('CWE-942')); assert.ok(!ids("res.headers['Access-Control-Allow-Origin']='https://a.example'; res.headers['Access-Control-Allow-Credentials']='true'").includes('CWE-942'));
  assert.ok(ids('CSRF protection exclusively by checking that Content-Type starts with text/plain').includes('CWE-352')); assert.ok(ids('resp = requests.get(user_supplied_url, timeout=5)').includes('CWE-918')); assert.deepEqual(ids('resp = requests.get("https://api.example.com/users", timeout=5)'), []);
  assert.deepEqual(ids('An S3 bucket with customer invoices is set public-read; object names are sequential invoice numbers.'), ['CWE-732', 'CWE-340']); assert.deepEqual(ids('The S3 bucket with customer invoices is not public.'), []);
});
test('faults told in ordinary words are found, and their safe counterparts are not', () => {
  const ids = (t) => weakIn(t).map((x) => x.id);
  assert.deepEqual(ids('Our API sends back whatever Origin header the caller gives and sets Access-Control-Allow-Credentials: true.'), ['CWE-942']); assert.deepEqual(ids('Our service fetches whatever link a user pastes.'), ['CWE-918']); assert.deepEqual(ids('Our S3 bucket is public and holds customer invoices named invoice-0001.pdf, invoice-0002.pdf.'), ['CWE-732', 'CWE-340']);
  for (const t of ['Our API reflects the Origin only if it is on an allowlist, with Access-Control-Allow-Credentials: true.', 'The browser opens any link the user pastes.', 'Our public bucket has no customer records in it, only logos.', 'The API returns the Origin of each order to the customer. It allows cookies.']) assert.deepEqual(ids(t), [], t);
});

test('an XML parser left on its defaults is XXE; a hardened one is not', () => {
  assert.deepEqual(weakIn('DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance(); DocumentBuilder db = dbf.newDocumentBuilder(); Document doc = db.parse(uploadInputStream);').map((x) => x.id), ['CWE-611']);
  assert.deepEqual(weakIn('DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance(); dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true); dbf.newDocumentBuilder().parse(in);'), []);
  assert.deepEqual(weakIn('$doc->loadXML($xml, LIBXML_NOENT | LIBXML_DTDLOAD);').map((x) => x.id), ['CWE-611']);
});
test('tokens in browser storage: high beside user-supplied HTML, medium alone, nothing when they are not kept there', () => {
  const a = weakIn('Review storing JWT session tokens in browser localStorage with no HttpOnly cookie alternative on an app that renders user-supplied HTML.'); assert.equal(a.length, 1); assert.equal(a[0].id, 'CWE-922'); assert.equal(a[0].severity, 'high');
  assert.equal(weakIn('We keep the access token in sessionStorage in our SPA. OK?')[0].severity, 'medium');
  assert.deepEqual(weakIn('Tokens are not stored in localStorage; we use HttpOnly cookies.'), []); assert.deepEqual(weakIn('localStorage holds the theme preference and the sidebar state.'), []);
});
test('template built from input, redirect to a request address, request fields in a query object, guessing with no limit, uploads that can run', () => {
  const id = (x) => weakIn(x).map((f) => f.id);
  assert.deepEqual(id('return render_template_string("<h1>Hello " + request.args.get("name") + "</h1>")'), ['CWE-1336']);
  assert.deepEqual(id('app.get("/go", (req, res) => res.redirect(req.query.next));'), ['CWE-601']);
  assert.deepEqual(id('const user = await User.findOne({ username: req.body.username, password: req.body.password });'), ['CWE-943']);
  assert.deepEqual(id('The login endpoint has no rate limiting and accepts unlimited password attempts.'), ['CWE-307']); assert.deepEqual(id('The rate limit on the API is 100 requests per minute.'), []);
  assert.deepEqual(id('Users can upload any file type to /var/www/html/uploads which is served directly, with only a client-side extension check.'), ['CWE-434']);
});
test('a scanner alert for the release that fixes the advisory is a false positive; for an older one it is valid', async () => {
  const rec = { id: 'GHSA-pq7c-x8g4-rvp6', aliases: ['CVE-2026-45554'], summary: 'NiceGUI: log-volume denial of service', affected: [{ package: { name: 'nicegui', ecosystem: 'PyPI' }, ranges: [{ type: 'ECOSYSTEM', events: [{ introduced: '0' }, { fixed: '3.12.0' }] }], database_specific: { last_known_affected_version_range: '<= 3.11.1' } }] };
  const a = await answerReview({ question: 'Our scanner flags nicegui==3.12.0 for GHSA-pq7c-x8g4-rvp6 (CVE-2026-45554). True positive or not?' }, { ask: async () => [], vuln: async () => rec });
  assert.equal(a.verdict, 'pass'); assert.match(a.answer, /^FALSE POSITIVE for nicegui 3\.12\.0: GHSA-pq7c-x8g4-rvp6 \/ CVE-2026-45554/); assert.match(a.answer, /3\.12\.0 is the release that fixes it/);
  const b = await answerReview({ question: 'Our scanner flags requests==2.32.3 for GHSA-pq7c-x8g4-rvp6. False positive?' }, { ask: async () => [], vuln: async () => rec }); assert.match(b.answer, /is an advisory for nicegui, not for requests/);
  const c = await answerReview({ question: 'Scanner flags nicegui==3.11.0 for GHSA-pq7c-x8g4-rvp6 (CVE-2026-45554). True positive?' }, { ask: async () => [{ id: 'GHSA-pq7c-x8g4-rvp6', aliases: ['CVE-2026-45554'], summary: 'NiceGUI: log-volume denial of service', affected: rec.affected, database_specific: { severity: 'MODERATE' } }], vuln: async () => rec });
  assert.equal(c.verdict, 'fail'); assert.match(c.answer, /^YES, THE ALERT IS VALID: nicegui 3\.11\.0/); assert.match(c.answer, /it is a true positive/);
});

test('a CVE record that names only the repository is followed to the advisory that names the package', async () => {
  const cve = { id: 'CVE-2021-23337', aliases: ['GHSA-35jh-r3h4-6jhm'], affected: [{ ranges: [{ type: 'GIT', repo: 'https://github.com/lodash/lodash', events: [{ introduced: '0' }, { fixed: 'c6e281b' }], database_specific: { extracted_events: [{ source: 'CPE_RANGE', range: [{ introduced: '0' }, { fixed: '4.17.21' }] }] } }] }] };
  const ghsa = { id: 'GHSA-35jh-r3h4-6jhm', aliases: ['CVE-2021-23337'], summary: 'Command Injection in lodash', affected: [{ package: { name: 'lodash', ecosystem: 'npm' }, ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '4.17.21' }] }] }] };
  const vuln = async (id) => (id === 'CVE-2021-23337' ? cve : id === 'GHSA-35jh-r3h4-6jhm' ? ghsa : null), opt = { ask: async () => [], vuln };
  const a = await answerReview({ question: 'Is lodash 4.17.21 affected by CVE-2021-23337?' }, opt);
  assert.match(a.answer, /^NOT AFFECTED: lodash 4\.17\.21 carries the fix: GHSA-35jh-r3h4-6jhm \/ CVE-2021-23337 \("Command Injection in lodash"\) affects lodash before 4\.17\.21/); assert.doesNotMatch(a.answer, /another package/);
  assert.match((await answerReview({ question: 'Does CVE-2021-23337 apply to lodash@4.17.22?' }, opt)).answer, /^NOT AFFECTED: lodash 4\.17\.22 carries the fix.*later than the fix in 4\.17\.21/);
  assert.match((await answerReview({ question: 'Our scanner flags lodash 4.17.21 for CVE-2021-23337. Valid alert?' }, opt)).answer, /^FALSE POSITIVE for lodash 4\.17\.21: /);
  // the advisory cannot be fetched: the repository named in the CVE record still settles it
  const b = await answerReview({ question: 'Is lodash 4.17.21 vulnerable to CVE-2021-23337?' }, { ask: async () => [], vuln: async (id) => (id === 'CVE-2021-23337' ? cve : null) });
  assert.match(b.answer, /^NOT AFFECTED: lodash 4\.17\.21 carries the fix/);
  // another package stays another package
  assert.match((await answerReview({ question: 'Is express 4.18.2 affected by CVE-2021-23337?' }, opt)).answer, /is an advisory for lodash, not for express/);
  assert.match((await answerReview({ question: 'Is the npm package left-pad@1.3.0 affected by CVE-2021-23337?' }, { ask: async () => [], vuln: async (id) => (id === 'CVE-2021-23337' ? cve : null) })).answer, /not for left-pad/);
});
