import test from 'node:test';
import assert from 'node:assert/strict';
import { answerDns, answerCert, revoked } from '../src/dnscert.js';

const Z = { 'a.com A': ['1.2.3.4'], 'a.com MX': ['10 mx.a.com', '5 mx0.a.com'], 'null.com MX': ['0 .'], '4.3.2.1.in-addr.arpa PTR': ['host.a.com'], 'www.a.com A': ['1.2.3.4'] };
const at = async (who, name, type) => ({ status: /gone/.test(name) ? 3 : /broken/.test(name) ? 2 : 0, ad: false, chain: name === 'www.a.com' ? ['a.com'] : [], soa: 'a.com', rows: (Z[`${name} ${type}`] || []).map((data) => ({ type, data, ttl: 300 })) }), ask = (question, more = {}) => answerDns({ question, ...more }, { at });
test('a record, no record, no name and a failing server are told apart', async () => {
  const a = await ask('What are the MX records of a.com?'); assert.equal(a.has_record, true); assert.match(a.answer, /MX: YES, 2 records/); assert.equal((await ask('Does a.com have CAA records?')).status, 'no_record'); assert.equal((await ask('A record for gone.com')).status, 'no_such_name'); assert.equal((await ask('A record for broken.com')).status, 'servfail');
  assert.equal((await ask('x', { name: 'a.com', record_type: 'TXT' })).has_record, false); assert.match((await ask('null.com MX')).answer, /null MX/); assert.equal((await ask('look it up')).status, 'name_missing');
});
test('an expected value is held against the answer, and an address is looked up in reverse', async () => {
  assert.equal((await ask('Does www.a.com resolve to 1.2.3.4?')).status, 'matches'); const b = await ask('Does www.a.com still point to 9.9.9.9?'); assert.equal(b.status, 'differs'); assert.match(b.answer, /^NO, www\.a\.com does not answer with 9\.9\.9\.9/); assert.match((await ask('Reverse DNS for 1.2.3.4')).answer, /PTR: YES, 1 record: host\.a\.com/);
});
test('a CAA question about an example domain gets the exact answer, not the general rule', async () => { assert.match((await ask("CAA for example.net is '0 issue \"letsencrypt.org\"'. Can DigiCert issue a certificate for it?")).answer, /^NO: the CAA record allows only letsencrypt\.org/); });
test('an alias question gets a plain yes or no, and a past date is not passed off as read', async () => { const a = await ask('Is a.com an alias of another host?', { record_type: 'CNAME' }); assert.match(a.answer, /^NO, a\.com is not an alias of another host.*1\.2\.3\.4/); assert.match((await ask('Does a.com A resolve at 2026-11-25 19:04 UTC?')).answer, /names 2026-11-25; DNS keeps no public history/); });
test('two resolvers that differ are both shown', async () => { const a = await answerDns({ question: 'TXT of a.com' }, { at: async (who, n, type) => ({ status: 0, chain: [], rows: [{ type, data: who, ttl: 60 }] }) }); assert.match(a.answer, /different TXT answers.*may still be spreading/); });
test('rules of DNS are explained without a lookup', async () => { assert.match((await ask('Can I put a CNAME at the apex?')).answer, /^NOT ALLOWED/); assert.match((await ask('Can a CNAME coexist with an MX record?')).answer, /^NOT VALID/); });
test('records given in the question are read as given', async () => {
  assert.match((await ask("Our MX records are '10 mail1.acme.com' and '20 mail2.acme.com'. Which is first and what if it is down?")).answer, /^mail1\.acme\.com receives mail first.*try mail2\.acme\.com \(20\)/); assert.match((await ask("Record: 'example.com. 86400 IN A 93.184.216.34'. Longest time a resolver may still serve the old address?")).answer, /^UP TO 86400 SECONDS \(1 day\)/);
  assert.match((await ask("Zone: 'www CNAME app.x.com' and 'www TXT \"v=spf1 -all\"'. Valid?")).answer, /^NOT VALID: www has both a CNAME and a TXT/); assert.match((await ask('CAA for a.com is 0 issue "letsencrypt.org". Can DigiCert issue a certificate?')).answer, /^NO: .*digicert\.com/); assert.match((await ask('CAA for a.com is 0 issue "letsencrypt.org". Can Let\'s Encrypt issue a certificate?')).answer, /^YES/);
  assert.match((await ask('dig output: status: NOERROR, ANSWER: 0 for AAAA shop.a.com. Does it exist?')).answer, /^THE NAME EXISTS BUT HAS NO AAAA/); assert.match((await ask('Validate the chain: b.a.com -> x.io -> y.net -> 5.6.7.8')).answer, /^VALID CHAIN: 2 CNAME steps/); assert.match((await ask('chain a.a.com -> b.a.com -> a.a.com')).answer, /^BROKEN/);
});
const now = new Date('2026-12-01T00:00:00Z'), C = (o = {}) => async () => ({ ok: true, error: null, protocol: 'TLSv1.3', from: new Date('2026-11-01'), to: new Date('2027-02-01'), issuer: { O: 'CA' }, subject: {}, san: ['a.com'], bits: 2048, ...o }), cert = (question, o, rev = false) => answerCert({ question }, { shake: C(o), isRevoked: async () => rev, now });
test('a certificate is valid only when dates, name, chain and revocation all hold', async () => {
  const a = await cert('Is the certificate of a.com valid?'); assert.equal(a.certificate_valid, true); assert.equal(a.days_left, 62); assert.equal((await cert('a.com cert?', {}, true)).certificate_valid, false); assert.match((await cert('a.com cert?', { ok: false, error: 'CERT_HAS_EXPIRED', to: new Date('2026-11-20') })).answer, /^NO.*it has expired.*expired 11 days ago/);
  assert.match((await cert('b.com cert?', { ok: false, error: 'ERR_TLS_CERT_ALTNAME_INVALID' })).answer, /other names/); assert.equal((await cert('a.com cert?', { to: new Date('2026-12-10') })).status, 'valid_expiring_soon'); assert.match((await cert('a.com cert?', {}, null)).answer, /revocation status could not be read/);
});
test('no answer is not called invalid, a private address is refused', async () => {
  const down = (code) => async () => { const e = new Error(code); e.code = code; throw e; }; assert.equal((await answerCert({ host: 'a.com' }, { shake: down('ETIMEDOUT') })).certificate_valid, null); assert.equal((await answerCert({ host: 'a.com' }, { shake: down('ENOTFOUND') })).certificate_valid, false); assert.equal((await answerCert({ question: 'certificate on 10.0.0.1?' })).status, 'refused');
});
test('a serial number is found in its issuer\'s list', async () => { const list = Buffer.from([0x30, 9, 0x02, 3, 0x00, 0xab, 0xcd, 1]), raw = Buffer.from('xx http://1.1.1.1/a.crl\u0000', 'latin1'), f = async () => new Response(list); assert.equal(await revoked({ raw, serial: 'ABCD' }, f), true); assert.equal(await revoked({ raw, serial: 'ABCE' }, f), false); assert.equal(await revoked({ raw: Buffer.from('none'), serial: '01' }, f), null); });
test('a name with accents is never cut into another site', async () => {
  let seen; const f = async (h) => { seen = h; return C()(); }; await answerCert({ question: 'Is münchen.de certificate valid?' }, { shake: f, isRevoked: async () => false, now }); assert.equal(seen, 'xn--mnchen-3ya.de'); assert.equal((await ask('A record of münchen.de')).name, 'xn--mnchen-3ya.de');
});
test('wildcards, pasted dates and error texts are answered from the question', async () => {
  const q = async (question) => answerCert({ question }, { shake: async () => { throw new Error('no lookup expected'); }, now });
  assert.match((await q('Does a certificate for *.example.com cover a.b.example.com?')).answer, /^NO: .*exactly one label/); assert.match((await q('Does *.example.com cover www.example.com?')).answer, /^YES/); assert.match((await q('Does *.example.com cover example.com itself?')).answer, /^NO: .*bare example\.com/);
  const d = await q('notBefore=Jan 1 00:00:00 2026 GMT notAfter=Mar 31 23:59:59 2026 GMT for shop.example.com. Valid today?'); assert.equal(d.certificate_valid, false); assert.match(d.answer, /^NOT VALID: it ended on 31 March 2026/); assert.match((await q('A cert expires on 2026-12-31. How many days are left as of 2026-12-29?')).answer, /^IN DATE: .*, 2 days after 29 December 2026/);
  assert.match((await q("What does 'unable to get local issuer certificate' mean?")).answer, /^THE CHAIN IS INCOMPLETE/); assert.match((await q('Is a self-signed certificate trusted by browsers?')).answer, /^NOT TRUSTED/);
});
