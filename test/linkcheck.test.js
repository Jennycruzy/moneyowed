import test from 'node:test';
import assert from 'node:assert/strict';
import { answerLink, linksIn, names, LISTS } from '../src/linkcheck.js';

const files = { phishtank: 'phish_id,url,phish_detail_url,submission_time,verified,verification_time,online,target\n1,https://bad-host.net/pay/,http://x/1,2026-12-01T00:00:00+00:00,yes,2026-12-02T00:00:00+00:00,yes,Other\n2,https://sites.google.com/view/fake-one,http://x/2,2026-12-01T00:00:00+00:00,yes,2026-12-02T00:00:00+00:00,yes,Other\n3,https://faceb00k-login.pages.dev/,http://x/3,2026-12-01T00:00:00+00:00,yes,2026-12-02T00:00:00+00:00,yes,Other\n77,"https://old-shop.com/x?a=1,2",http://www.phishtank.com/phish_detail.php?phish_id=77,2026-12-01T00:00:00+00:00,yes,2026-12-02T00:00:00+00:00,yes,PayPal\n', cert: 'fraud.pl\n', phishdb: 'fraud.pl\nwww.stolen.org\npages.dev\n', metamask: JSON.stringify({ blacklist: ['drain-wallet.io'] }) };
const get = async (k) => ({ data: await LISTS[k].read(files[k]) }), calm = async () => ({ cloudflare: false, quad9: false, exists: true }), now = new Date('2026-12-29T22:00:00Z');
const run = (question, o = {}) => answerLink({ question, ...o.q }, { get, dns: calm, age: async () => '2015-01-01', follow: async () => null, bad: async () => [], now, ...o });

test('links are read in every way people write them, and file names and list names are not links', () => {
  const h = (t) => linksIn(t).map((x) => x.host); assert.deepEqual(h('see hxxps://evil[.]site[.]com/a and "http://b.co/x)".'), ['evil.site.com', 'b.co']); assert.deepEqual(h('is evil(dot)com on phishtank.com?'), ['evil.com']); assert.deepEqual(h('is phishtank.com safe'), ['phishtank.com']);
  assert.deepEqual(h('open report.pdf and index.html'), []); assert.deepEqual(h('mail from pay@fake-bank.co.uk'), ['fake-bank.co.uk']); assert.deepEqual(h('http://1.2.3.4:8000/x.exe'), ['1.2.3.4']); assert.deepEqual(h('is münchen.de safe'), ['xn--mnchen-3ya.de']);
});
test('a listed page, its target and a listed name are found with their source', async () => {
  const a = await run('Is https://www.bad-host.net/pay listed for phishing?'); assert.equal(a.verdict, 'malicious'); assert.deepEqual(a.flagged_by, ['PhishTank']); assert.match(a.answer, /^MALICIOUS: .* flagged by 1 of 6 sources/); const b = await run('check https://old-shop.com/x?a=1,2'); assert.match(b.answer, /since 2026-12-01, posing as PayPal \(entry 77\)/);
  const c = await run('Is login.fraud.pl/x safe?'); assert.equal(c.detections, 2); assert.deepEqual(c.flagged_by, ['CERT Polska', 'Phishing.Database']); assert.equal((await run('is stolen.org bad?')).verdict, 'malicious'); assert.equal((await run('https://drain-wallet.io')).verdict, 'malicious');
});
test('another page on the same host is a warning; on a host shared by everyone it says nothing', async () => {
  const a = await run('Is https://bad-host.net/other safe?'); assert.equal(a.verdict, 'suspicious'); assert.equal(a.detections, 0); assert.match(a.answer, /1 other page on this host is listed/); assert.equal((await run('Is https://sites.google.com/view/mine safe?')).verdict, 'not_listed'); assert.equal((await run('Is https://sites.google.com/view/fake-one safe?')).verdict, 'malicious');
  assert.equal((await run('Is https://my-notes.pages.dev safe?')).verdict, 'not_listed', 'a listed hosting service does not condemn its customers');
});
test('nothing listed is never called safe, and signs in the address are named', async () => {
  const a = await run('Is https://bbc.co.uk/news safe?'); assert.equal(a.verdict, 'not_listed'); assert.match(a.answer, /does not prove it safe/); const b = await run('https://paypal.com.secure-login.top/a'); assert.equal(b.verdict, 'suspicious'); assert.match(b.answer, /real domain is secure-login\.top/); assert.match((await run('https://www.microsoft.com@evil-site.org/x')).answer, /goes to evil-site\.org/);
  const c = await run('Is https://plain-shop.com ok?', { age: async () => '2026-12-20' }); assert.equal(c.verdict, 'suspicious'); assert.match(c.answer, /registered only 9 days ago/);
});
test('the DNS services, a named source, a past date and a stated count', async () => {
  const dns = async () => ({ cloudflare: false, quad9: true, exists: true }), a = await run('Was x-site.org blocked by Quad9 on 2026-12-01?', { dns }); assert.match(a.answer, /^YES, Quad9 DNS flags it/); assert.match(a.answer, /names 2026-12-01; the sources were read today/); assert.match((await run('Is x-site.org in PhishTank?')).answer, /^NO, PhishTank does not flag it/);
  const b = await run('VirusTotal shows 12/94 engines flag https://x-site.org, block?'); assert.match(b.answer, /12 of 94 engines; that was not checked here, but if right/); assert.match(b.answer, /Not read here: VirusTotal/); assert.match((await run('What does 127.0.1.4 from dbl.spamhaus.org mean?')).answer, /^LISTED.*phishing/);
});
test('a short link is followed to its destination, and a bare address is held against the address lists', async () => {
  const a = await run('Is https://bit.ly/abc safe?', { follow: async () => 'https://fraud.pl/win' }); assert.equal(a.verdict, 'malicious'); assert.match(a.answer, /MALICIOUS DESTINATION.*leads to https:\/\/fraud\.pl\/win/); assert.equal((await run('Is https://bit.ly/abc safe?')).verdict, 'not_listed');
  const b = await run('http://45.148.10.5/x.exe', { bad: async () => [{ name: 'blocklist.de', hit: 'reported for attacks' }] }); assert.deepEqual(b.flagged_by, ['blocklist.de']); assert.equal((await run('http://192.168.1.4/a')).status, 'reserved_name');
});
test('a source that is down is named, no source at all is no answer, and no link is no answer', async () => {
  const a = await run('Is https://bbc.co.uk safe?', { get: async (k) => { if (k === 'cert') throw new Error('off'); return get(k); }, dns: async () => ({ cloudflare: null, quad9: false, exists: true }) }); assert.match(a.answer, /4 sources read/); assert.match(a.answer, /Could not be read just now: CERT Polska, Cloudflare security DNS/);
  const off = async () => { throw new Error('off'); }; assert.equal((await run('Is https://bbc.co.uk safe?', { get: off, dns: off })).status, 'lists_unavailable'); assert.equal((await run('Is this link safe?')).status, 'url_missing'); assert.equal((await run('Check https://login-update.example.com')).status, 'reserved_name');
});
test('a long list is searched by fingerprint, and a hostile question is read quickly', async () => {
  const n = await names(Array.from({ length: 50000 }, (_, i) => `n${i}.com`)); assert.equal(n.size, 50000); assert.ok(n.has('n49999.com') && !n.has('n50000.com'));
  for (const x of ['a.', 'a-', 'http://', 'http://a', '1.', 'a@', 'a.b/', '[.]', 'é.', '12/94 ']) { const s = Date.now(); await run(x.repeat(8000 / x.length)); assert.ok(Date.now() - s < 700, `${x} took ${Date.now() - s} ms`); }
});

test('true or false, how many, and why .zip is risky are answered first', async () => {
  assert.match((await run('Is https://bbc.co.uk safe? Answer safe true or false.')).answer, /^SAFE: TRUE\. Reason: it is on none of the 6 phishing and malware lists read, and the address itself shows no warning sign; bbc\.co\.uk has been registered since 2015-01-01\. NOT LISTED/); assert.match((await run('How many databases flag https://bbc.co.uk?')).answer, /^0 of 6 sources flag it/); assert.match((await run('`https://company.com@invoice-pdf.zip`: Why are `.zip` and `.mov` TLDs flagged as elevated phishing risk?')).answer, /^WHY \.zip/);
});

test('evidence supplied in the question is answered from that evidence, with no live reading', async () => {
  const dead = async () => { throw new Error('no list may be read'); }, o = { get: dead, dns: dead, age: dead };
  const a = await run('Compare the hostname in https://kelbrant.online/ with the CERT.PL Warning List saved 2026-10-31T19:27:04+00:00. Do not replace the supplied evidence with a live scan. Supplied search of all 126244 active source records; null means no exact match: {"kelbrant.online":{"RegisterPositionId":638363,"DomainAddress":"kelbrant.online","InsertDate":"2026-07-15T01:50:47+00:00","DeleteDate":null},"online":null}', o);
  assert.equal(a.status, 'listed_in_supplied_evidence'); assert.match(a.answer, /^LISTED IN THE SUPPLIED EVIDENCE: kelbrant\.online has an exact entry in the CERT\.PL Warning List saved 2026-10-31T19:27:04\+00:00/); assert.match(a.answer, /RegisterPositionId 638363/); assert.match(a.answer, /DeleteDate is null, so the entry had not been removed/); assert.match(a.answer, /all 126244 active records/); assert.match(a.answer, /not on "online"/); assert.match(a.answer, /no live scan was run/);
  const b = await run('Use only the supplied evidence, no live lookup. OpenPhish snapshot saved 2026-11-02T08:00:00+00:00: {"pay-secure-dhl.top":null,"top":null}. Is hxxps://pay-secure-dhl[.]top/track on the list?', o); assert.equal(b.status, 'not_in_supplied_evidence'); assert.equal(b.detections, 0);
  const c = await run('Supplied CERT.PL record, do not replace with a live scan, list saved 2026-10-31T00:00:00+00:00: {"oldshop.pl":{"RegisterPositionId":1200,"DomainAddress":"oldshop.pl","InsertDate":"2025-01-05T00:00:00+00:00","DeleteDate":"2025-03-01T00:00:00+00:00"}}', { ...o, q: { url: 'https://oldshop.pl/' } }); assert.match(c.answer, /^NOT AN ACTIVE ENTRY/);
  const d = await run('Is https://www.postgresql.org listed anywhere? We provided this link to customers.'); assert.equal(d.status, 'not_listed'); assert.match(d.answer, /^NOT LISTED/);
});
test('safe true or false comes with its reason, and a login question gets a plain no for a lookalike', async () => {
  const a = await run('Is https://github.com/ safe to visit, or is it phishing/malware/unwanted software? Answer safe true or false with a reason.'); assert.match(a.answer, /^SAFE: TRUE\. Reason: it is on none of the \d phishing and malware lists read, and the address itself shows no warning sign; github\.com is a long-established, widely used site\. /); assert.doesNotMatch(a.answer, /does not prove it safe/);
  const b = await run('Is https://paypa1-secure.top/login safe, true or false?'); assert.match(b.answer, /^SAFE: FALSE\. Reason: it is on no list, but the address shows the signs of a fake page\./);
  const c = await run('Should I type my login details into https://bradescoblack-convite.com?', { dns: async () => ({ cloudflare: false, quad9: false, exists: false }) }); assert.equal(c.verdict, 'suspicious'); assert.match(c.answer, /^NO: do not type your login details there\. The name does not even resolve now/); assert.match(c.answer, /carries the name bradesco but is not that company's own domain/);
  const d = await run('Check https://bradescoseguros.com.br for me'); assert.equal(d.verdict, 'not_listed'); const e = await run('Can I sign in at https://www.nubank.com.br ?'); assert.equal(e.verdict, 'not_listed'); assert.match(e.answer, /^NO LISTING AGAINST IT/);
});

test('a brand or a whole other address shown in front of an unrelated domain is a warning sign', async () => {
  const { shape } = await import('../src/linkcheck.js'), w = (u) => { const h = new URL(u).hostname; return shape({ url: u, host: h, typed: u }).reduce((a, s) => a + s[0], 0); }, says = (u) => shape({ url: u, host: new URL(u).hostname, typed: u }).map((s) => s[1]).join('; ');
  assert.ok(w('http://secure-appleid.com.verify-account.info/login') >= 40); assert.match(says('http://secure-appleid.com.verify-account.info/login'), /puts the name apple in front, but the real domain is verify-account\.info/);
  assert.ok(w('https://paypal.com.user-settings.net/') >= 40); assert.match(says('https://paypal.com.user-settings.net/'), /paypal/);
  assert.ok(w('https://mybank-online.com.session-check.org/auth') >= 40); assert.match(says('https://mybank-online.com.session-check.org/auth'), /shows another address \(mybank-online\.com\) in front, but the real domain is session-check\.org/);
  assert.ok(w('https://www.amazonpay.customer-desk.info/') >= 40);
  // a company's own names, and ordinary subdomains, carry no such sign
  assert.ok(w('https://appleid.apple.com/') < 40); assert.ok(w('https://docs.pineapple-farm.org/') < 40); assert.ok(w('https://shop.example.co.uk/') < 40); assert.ok(w('https://www.amazon.com.mx/') < 40);
});

test('Google\'s Safe Browsing test pages are reported as listed on purpose, under the threat their name gives', async () => {
  const a = await run('Does http://testsafebrowsing.appspot.com/s/unwanted.html appear on unwanted-software blacklists?');
  assert.equal(a.verdict, 'malicious'); assert.equal(a.detections, 1); assert.deepEqual(a.flagged_by, ['Google Safe Browsing (test entry, listed on purpose)']);
  assert.match(a.answer, /^YES, LISTED ON PURPOSE: .*test page for unwanted software.*the page itself is harmless.*was not read live here/);
  assert.match((await run('Is http://testsafebrowsing.appspot.com/s/phishing.html listed?')).answer, /test page for phishing \(social engineering\)/);
  // the front page of the test site is not itself a listed page
  const home = await run('Is https://testsafebrowsing.appspot.com/ safe?'); assert.equal(home.verdict, 'not_listed'); assert.match(home.answer, /^A TEST PAGE:/);
});
