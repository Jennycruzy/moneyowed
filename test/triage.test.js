import test from 'node:test';
import assert from 'node:assert/strict';
import { vectorScore, answerTriage, facts, stated, around, weigh, records, readNvd, readKev, readOrg } from '../src/triage.js';
import { httpFact } from '../src/httpfacts.js';

const R = { 'CVE-2024-0001': [9.8, 0.02], 'CVE-2024-0002': [7.5, 0.97], 'CVE-2024-0003': [5.4, 0.001], 'CVE-2021-44228': [10, 0.9999] };
const fetchRecords = async (ids) => { const out = new Map(), miss = []; for (const i of ids) { if (R[i]) out.set(i, { id: i, state: 'published', cvss: R[i][0], version: '3.1', by: 'NVD', text: 'A flaw.', epss: R[i][1], epssRead: true }); else miss.push({ id: i, why: 'no such record' }); } return { out, miss }; };
const fetchKev = async () => ({ day: '2026-12-29', of: { 'CVE-2024-0002': { added: '2024-02-01', due: '2024-02-22', ransom: true, name: 'Acme Gateway' }, 'CVE-2021-44228': { added: '2021-12-10', due: '2021-12-24', ransom: true, name: 'Apache Log4j2' } } });
const ask = (question, cve_id) => answerTriage({ question, cve_id }, { fetchRecords, fetchKev, now: new Date('2026-12-29T20:00:00Z') });

test('known exploitation goes before a higher CVSS', async () => { const a = await ask('Prioritise CVE-2024-0001, CVE-2024-0002 and CVE-2024-0003'); assert.deepEqual(a.order, ['CVE-2024-0002', 'CVE-2024-0001', 'CVE-2024-0003']); assert.match(a.answer, /CVE-2024-0002 goes before CVE-2024-0001 although its CVSS is lower/); assert.equal(a.cvss_base_score, 7.5); });
test('an order by CVSS alone is given when asked for', async () => { assert.deepEqual((await ask('Rank by CVSS: CVE-2024-0002, CVE-2024-0001')).order, ['CVE-2024-0001', 'CVE-2024-0002']); });
test('what each system is moves it, whether named before or after the CVE', async () => {
  const a = around('We have CVE-2024-0001 on an internal build server and CVE-2024-0003 on a public web shop. Which first?', ['CVE-2024-0001', 'CVE-2024-0003']).own; assert.match(a.get('CVE-2024-0001'), /internal/); assert.doesNotMatch(a.get('CVE-2024-0001'), /public/);
  const b = around('Our payment gateway has CVE-2024-0001, the internal wiki has CVE-2024-0003.', ['CVE-2024-0001', 'CVE-2024-0003']).own; assert.match(b.get('CVE-2024-0001'), /payment/); assert.match(b.get('CVE-2024-0003'), /internal wiki/); assert.doesNotMatch(b.get('CVE-2024-0003'), /payment/);
});
test('findings without a CVE are ranked on their own figures, with their own labels', async () => {
  const a = await ask('Triage: A) SQL injection in public checkout API, CVSS 8.6, internet-facing; B) Outdated jQuery on internal admin page, CVSS 6.1, internal only; C) RCE in build server, CVSS 9.8, air-gapped, no known exploit; D) Auth bypass on VPN gateway, CVSS 7.5, actively exploited. What is the fix order?');
  assert.deepEqual(a.order.map((x) => x[0]), ['D', 'A', 'B', 'C']); assert.match(a.answer, /no public record was looked up/); assert.equal(a.cve_id, null);
  assert.deepEqual(stated('Findings: Exposed Redis (critical, 9.8, internet-facing), TLS 1.0 enabled (medium, 5.3, internal)').map((x) => x.cvss), [9.8, 5.3]);
});
test('no severity is invented', async () => {
  const none = await ask('Rank these 12 findings on an internet-facing payments service.'); assert.equal(none.status, 'findings_missing'); assert.equal(none.cvss_base_score, null);
  const a = await ask('Prioritise CVE-2099-9999 and CVE-2024-0001'); assert.match(a.answer, /Not ranked: CVE-2099-9999 \(no such record\)/); assert.equal((await ask('Triage CVE-2099-9999')).status, 'not_found');
  await assert.rejects(answerTriage({ question: 'Triage CVE-2024-0001' }, { fetchKev, fetchRecords: async (ids) => ({ out: new Map(), miss: ids.map((id) => ({ id, why: 'not readable now' })) }) }));
  assert.match((await answerTriage({ question: 'Triage CVE-2024-0001' }, { fetchRecords, fetchKev: async () => { throw new Error('down'); } })).answer, /exploitation is not confirmed/);
});
test('names, limits, a wrong score in the question, and the rule itself', async () => {
  assert.equal((await ask('How urgent is Log4Shell?')).cve_id, 'CVE-2021-44228'); assert.match((await ask('We can only patch one: CVE-2024-0001, CVE-2024-0002')).answer, /If only 1 can be done now: CVE-2024-0002\./);
  assert.match((await ask('An auditor says CVE-2024-0001 scores 7.0. Is it right?')).answer, /CVSS 9\.8 critical \(NVD\), not the 7 in the question/); assert.equal((await ask('Should a KEV entry with CVSS 7.5 be patched before a 9.8 with no known exploit?')).status, 'explained');
});
test('facts are read with their negations', () => { const f = facts('not in KEV, internal only, no public exploit, EPSS 12%'); assert.deepEqual([f.used, f.exposed, f.poc, f.epss], [false, false, false, 0.12]); assert.equal(facts('actively exploited, internet-facing').used, true); assert.ok(weigh({ used: true, cvss: 7 }) > weigh({ cvss: 10, epss: 0.05 })); });
test('the published records are read: NVD primary score, KEV, CVE record', () => {
  const r = readNvd({ id: 'X', descriptions: [{ lang: 'en', value: 'd' }], metrics: { cvssMetricV31: [{ source: 'v@x', type: 'Secondary', cvssData: { baseScore: 9.4, version: '3.1' } }, { source: 'nvd@nist.gov', type: 'Primary', cvssData: { baseScore: 7.5, version: '3.1' } }] } }); assert.deepEqual([r.cvss, r.by, r.other.cvss], [7.5, 'NVD', 9.4]);
  assert.equal(readKev({ dateReleased: '2026-12-29T1', vulnerabilities: [{ cveID: 'A', dateAdded: 'd', dueDate: 'e', knownRansomwareCampaignUse: 'Known', vendorProject: 'V', product: 'P' }] }).of.A.ransom, true); assert.equal(readOrg({ cveMetadata: { cveId: 'Z', state: 'REJECTED' }, containers: {} }).state, 'rejected');
});
test('health-check questions with no address are answered from how probes work', () => { assert.match(httpFact('What is the difference between a liveness and a readiness probe?'), /restarted/); assert.match(httpFact('If /health returns 200 but the body says {"status":"degraded"}, is the API healthy?'), /^Not healthy/); assert.match(httpFact('Should a health check follow a 301 redirect?'), /^Follow/); assert.equal(httpFact('Is GitHub healthy?'), null); });
test('flaws described only by their figures are still told apart', async () => {
  assert.deepEqual((await ask('Which matters more, vuln with CVSS 9.8 and EPSS 0.2% or vuln with CVSS 7.8 and EPSS 92%?')).order, ['the CVSS 7.8 flaw', 'the CVSS 9.8 flaw']);
  const a = await ask('Finding A has CVSS 9.8 on an isolated test host. Finding B has CVSS 7.2 with active exploitation on the customer portal. Finding C has CVSS 8.1 with a public PoC on an internal HR system. Prioritise.'); assert.deepEqual(a.order, ['Finding B: on the customer portal', 'Finding C: on an internal HR system', 'Finding A: on an isolated test host']);
});
test('when NVD does not answer, the kept NVD record is used, then the CVE record under its own name', async () => {
  const json = async (u) => { if (/epss/.test(u)) return { data: [] }; if (/CVE-2030-1111/.test(u)) return { cveMetadata: { cveId: 'CVE-2030-1111', state: 'PUBLISHED' }, containers: { cna: { metrics: [{ cvssV3_1: { baseScore: 9.4, version: '3.1' } }] } } }; throw new Error('HTTP 404'); };
  const { out, miss } = await records(['CVE-2030-1111', 'CVE-2030-2222'], { ask: async () => { throw new Error('HTTP 429'); }, json }); assert.deepEqual([out.get('CVE-2030-1111').cvss, out.get('CVE-2030-1111').by], [9.4, 'the CVE record']); assert.deepEqual(miss, [{ id: 'CVE-2030-2222', why: 'no such record' }]);
});
test('a rule or policy in the question is followed as written', async () => {
  const a = await ask('CVE-2024-0001 on the mail relay, 40 users, CVSS 9.8, in CISA KEV; CVE-2024-0003 on the invoice server, 160 users, CVSS 5.5, not in CISA KEV; CVE-2024-0002 on the database host, 300 users, CVSS 8.1, in CISA KEV. Exploited bugs (in KEV) come before the others, and user count, not score, settles each group. Rank all three.'); assert.deepEqual(a.order, ['CVE-2024-0002', 'CVE-2024-0001', 'CVE-2024-0003']);
  const b = await ask('Triage into a patch order. Policy: known exploited (KEV) first, then highest CVSS. CVE-2024-0003 on a laptop fleet, CVSS 8.4, not in KEV; CVE-2021-44228 on an internet-facing server, CVSS 5.9, not in KEV; CVE-2024-0001 on a lab machine, CVSS 9.8, not in KEV.'); assert.deepEqual(b.order, ['CVE-2024-0001', 'CVE-2024-0003', 'CVE-2021-44228']);
  const c = await ask('The login service: CVE-2024-0001 (CVSS 6.1, EPSS 0.29%), CVE-2024-0002 (CVSS 2.5, EPSS 25%), CVE-2024-0003 (CVSS 7.0, EPSS 0.30%). Policy: CISA KEV 1 day; otherwise EPSS 20% or more 7 days; otherwise CVSS 7.0 or more 14 days; the rest 28 days. How many days does each one get? No item here is in CISA KEV.');
  assert.deepEqual(c.findings.map((x) => [x.finding, x.action.split(' (')[0]]), [['CVE-2024-0002', '7 days'], ['CVE-2024-0003', '14 days'], ['CVE-2024-0001', '28 days']]);
});
test('internet-facing wins over an internal system named beside it, and NVD\'s own score over a vendor\'s', () => { assert.equal(facts('exposed on our internet-facing gateway protecting internal treasury dashboards').exposed, true); assert.equal(facts('internal server, not internet-facing').exposed, false); assert.equal(facts('exposed internally on the corporate LAN').exposed, false); assert.equal(readNvd({ id: 'X', metrics: { cvssMetricV31: [{ source: 'v@x', type: 'Secondary', cvssData: { baseScore: 5.5, version: '3.1' } }, { source: 'nvd@nist.gov', type: 'Secondary', cvssData: { baseScore: 10, version: '3.1' } }] } }).cvss, 10); });
test('a scan that names a package but no CVE number is looked up', async () => {
  const none = await answerTriage({ question: 'A scan flags lodash version 4.17.21 with prototype pollution.' }, { fetchFlaws: async () => [], fetchKev: async () => null }); assert.equal(none.status, 'not_confirmed');
  const flaw = [{ id: 'CVE-2025-13465', title: 'Prototype Pollution in lodash', fixed: '4.17.23' }], a = await answerTriage({ question: 'Dependency scan flags lodash version 4.17.21 with prototype pollution, but the app never passes untrusted JSON into merging functions.' }, { fetchFlaws: async () => flaw, fetchKev: async () => ({ day: '2026-12-01', of: {} }), fetchRecords: async (ids) => ({ out: new Map(ids.map((i) => [i, { id: i, cvss: 6.5, version: '3.1', by: 'NVD', epss: 0.001, text: 'x' }])), miss: [] }) });
  assert.match(a.answer, /CVE-2025-13465.*fixed in 4\.17\.23/); assert.doesNotMatch(a.answer, /^FIX/); assert.match(a.answer, /no untrusted input reaches/);
});
test('where the findings sit is kept when the same sentence also gives the ranking words', async () => {
  const a = await answerTriage({ question: 'Rank these findings on our internet-facing storefront by exploitability and business impact, and say why. - CVE-2023-5905: export plugin - CVE-2024-8912: Looker' }, { fetchKev: async () => ({ day: '2026-12-01', of: {} }), fetchRecords: async (ids) => ({ out: new Map(ids.map((i) => [i, { id: i, cvss: 8.1, version: '3.1', by: 'NVD', epss: 0.007, text: 'x' }])), miss: [] }) }); assert.match(a.answer, /internet-facing/); assert.doesNotMatch(a.answer, /backlog/);
});

test('findings told in sentences are ranked, and CVE numbers they do not name are left out', async () => {
  const a = await ask('Our core banking application has a deserialization CVE (CVSS 9.8). It is not exposed to the internet, only on the corporate intranet. Meanwhile, our public mobile app backend has a CVE for an authorization bypass (CVSS 7.1). The first has no active exploit, the second is being used in a coordinated attack. Rank them.', 'CVE-2024-0001, CVE-2024-0002');
  assert.deepEqual(a.order, ['public mobile app backend', 'core banking application']); assert.match(a.answer, /CVE-2024-0001, CVE-2024-0002\) are not named in it, so they were not used/); assert.equal(a.cve_id, null);
  assert.equal((await ask('Which of these goes first?', 'CVE-2024-0001, CVE-2024-0002')).first, 'CVE-2024-0002');
});
test('a CVSS vector is scored by the published formula', async () => {
  assert.equal(vectorScore('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H'), 9.8); assert.equal(vectorScore('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H'), 10); assert.equal(vectorScore('CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N'), 6.1); assert.equal(vectorScore('CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H'), 7.8); assert.equal(vectorScore('CVSS:3.1/AV:N'), null);
  const a = await ask('Rank these. A: the payments API (internet-facing), CVSS v3.1 vector CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H, no known exploitation. B: the VPN gateway (internet-facing), CVSS v3.1 vector CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N, listed in the CISA Known Exploited Vulnerabilities catalogue.'); assert.match(a.first, /^B: the VPN gateway/); assert.match(a.answer, /worked out from its vector/);
});
test('CVSS multiplied by EPSS is worked out on the figures given', async () => { const a = await ask('Order by CVSS multiplied by EPSS: CVE-2024-0001 (CVSS 6.3, EPSS 0.30%), CVE-2024-0003 (CVSS 7.8, EPSS 0.13%), CVE-2024-0002 (CVSS 4.6, EPSS 0.17%)'); assert.deepEqual(a.order, ['CVE-2024-0001', 'CVE-2024-0003', 'CVE-2024-0002']); assert.match(a.answer, /6\.3 × 0\.3% = 0\.0189/); });
test('a closing sentence is read as being about the finding it names', async () => {
  const a = await ask('We have an SQL injection in our public shop (CVSS 8.1) and a CVSS 9.1 flaw in the internal wiki. The shop flaw is being exploited. Which first?'); assert.deepEqual(a.order, ['public shop', 'internal wiki']);
  const b = await ask('The VPN gateway has a CVSS 7.5 bug. The HR portal has a CVSS 9.8 bug. Attackers are already exploiting the VPN gateway bug. What do we patch first?'); assert.deepEqual(b.order, ['VPN gateway', 'HR portal']);
  const c = await ask('Which first: finding A, CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H on an internet-facing API, or finding B, CVSS:3.1/AV:L/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N on an internal server?'); assert.deepEqual(c.order, ['finding A', 'finding B']);
  const d = await ask('Two bugs: one in the login page scored CVSS 6.4, one in the backup server scored CVSS 7.9. Both are being exploited. The backup server is internal.'); assert.deepEqual([...d.order].sort(), ['backup server', 'login page']); assert.equal((d.answer.match(/actively exploited as stated/g) || []).length, 2);
});

test('a lone CVSS vector is scored and explained; two findings in one sentence are ranked', async () => {
  const { answerTriage } = await import('../src/triage.js'), none = { fetchRecords: async () => ({ out: new Map(), miss: [] }), fetchKev: async () => null, fetchFlaws: async () => [] };
  const a = await answerTriage({ question: 'Score this vector and say how urgent it is: CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H' }, none);
  assert.equal(a.cvss_base_score, 9.8); assert.match(a.answer, /^CVSS 9\.8, CRITICAL: fix it this week, and now if the system faces the internet/); assert.match(a.answer, /no privileges needed/);
  const b = await answerTriage({ question: 'What is the base score of CVSS:3.1/AV:L/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N and when do we need to patch?' }, none);
  assert.equal(b.cvss_base_score, 1.8); assert.match(b.answer, /^CVSS 1\.8, LOW: put it on the scheduled backlog/);
  const c = await answerTriage({ question: 'Our internet-facing VPN gateway has a finding with vector CVSS:3.0/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H. How urgent?' }, none);
  assert.equal(c.cvss_base_score, 10); assert.match(c.answer, /^CVSS 10\.0, CRITICAL: fix it now/);
  const d = await answerTriage({ question: 'Two findings: a stored XSS in the admin panel with vector CVSS:3.1/AV:N/AC:L/PR:H/UI:R/S:C/C:L/I:L/A:N, and an unauthenticated remote code execution on a lab server that is powered off and unplugged. Which first?' }, none);
  assert.match(d.answer, /^FIRST: a stored XSS in the admin panel\. .*CVSS 4\.8 medium/); assert.match(d.answer, /No\. 2 cannot be reached while it is off/);
  // no vector and no figures: still not ranked, nothing is made up
  assert.equal((await answerTriage({ question: 'Which of our vulnerabilities should we fix first?' }, none)).cvss_base_score, null);
  assert.equal((await answerTriage({ question: 'Rank these findings for me please.' }, none)).status, 'findings_missing');
});

test('exposure stated as a field of a scanner export is read', async () => {
  const { facts, answerTriage } = await import('../src/triage.js');
  assert.equal(facts('asset criticality=low; internet_exposed=false; remediation_available=true').exposed, false);
  assert.equal(facts('Internet-facing: yes, criticality: high').exposed, true);
  assert.equal(facts('internet exposed: no').exposed, false);
  assert.equal(facts('externally_exposed = true').exposed, true);
  // ordinary prose is read as before
  assert.equal(facts('It runs on an internet-facing web server').exposed, true); assert.equal(facts('The server is internal only').exposed, false); assert.equal(facts('A flaw in the parser').exposed, null);
  const kev = { day: '2026-12-30', of: { 'CVE-2019-0708': { added: '2021-11-03', due: '2022-05-03', ransom: true, name: 'Microsoft Remote Desktop Services' } } }, rec = { id: 'CVE-2019-0708', state: 'published', cvss: 9.8, version: '3.1', by: 'NVD', epss: 0.999, epssRead: true, text: 'A remote code execution vulnerability exists in Remote Desktop Services' };
  const a = await answerTriage({ cve_id: 'CVE-2019-0708', question: 'Review this CVE for the stated hypothetical environment. Finding: CVE-2019-0708; NVD CVSS v3.1 9.8 (CRITICAL); CISA KEV catalog entry added 2021-11-03; asset criticality=low; internet_exposed=false; remediation_available=true.' }, { fetchRecords: async () => ({ out: new Map([['CVE-2019-0708', rec]]), miss: [] }), fetchKev: async () => kev });
  assert.match(a.answer, /^FIX THIS WEEK: CVE-2019-0708/); assert.match(a.answer, /internal only; lower-value asset/);
});

test('how a CVSS base metric is chosen is explained from the specification', async () => {
  const { metricQuestion: f, answerTriage: g } = await import('../src/triage.js');
  const a = await g({ question: 'Deciding CVSS v3.1 scope parameter for a XXE vulnerability. It can do a port scan by sending a malicious XML. The security authorities of the resources can change along with the deployment. In that case how should we proceed the scope value to calculate the CVSS score? What is the common practice?' });
  assert.equal(a.status, 'explained'); assert.match(a.answer, /^WHEN IT DEPENDS ON THE DEPLOYMENT, SCORE THE REASONABLE WORST CASE: Scope Changed \(S:C\)/); assert.match(a.answer, /"assumes the reasonable worst case impact across different deployed environments"/); assert.match(a.answer, /S:U\/C:L\/I:N\/A:N is 5\.3 and .*S:C\/C:L\/I:N\/A:N is 5\.8/); assert.match(a.answer, /application that parses the XML/);
  assert.match(f('In CVSS 3.1, when is Attack Vector Local and when Network for a flaw used over SSH?'), /^ATTACK VECTOR IS CHOSEN BY HOW FAR AWAY/);
  assert.match(f('Which CVSS privileges required value fits a flaw that needs an ordinary account?'), /^PRIVILEGES REQUIRED IS WHAT THE ATTACKER MUST HOLD/);
  assert.match(f('How do I decide the CVSS user interaction metric for a phishing-dependent bug?'), /^USER INTERACTION IS REQUIRED ONLY WHEN/);
  assert.doesNotMatch(f('What does CVSS scope changed mean in general?'), /parses the XML/);
  // a ranking question, a named CVE or a vector to score is left to the other rules
  for (const q of ['How should we order our findings?', 'What is the CVSS scope of CVE-2021-44228?', 'Score this: CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H what does scope mean here']) assert.equal(f(q), null, q);
});
