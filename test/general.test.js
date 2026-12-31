import test from 'node:test';
import assert from 'node:assert/strict';
import { generalAnswer, withGeneral, withPast, pastAsk, filingDeadline, targetsIn } from '../src/general.js';
import { sumCase } from '../src/invoicesums.js';
import { fxCase } from '../src/invoicefx.js';
import { netCase, termCase } from '../src/invoicecalc.js';
import { deliveryOnTime, orderSums } from '../src/poterms.js';
import { readQuestion } from '../src/slaterms.js';
import { statedCert } from '../src/dnscert.js';
import { usual, sharedHost, handheld, answerTriage } from '../src/triage.js';
import { stated } from '../src/ipcheck.js';

const now = new Date('2026-12-31T12:00:00Z');

test('a general question in a miner\'s subject gets a fixed answer', () => {
  assert.match(generalAnswer('links', 'What is a blanket purchase order?'), /one standing order with a supplier/);
  assert.match(generalAnswer('email-security', 'What does pct=50 do in a DMARC record?'), /pct=50 applies it to half/);
  assert.match(generalAnswer('sanctions', 'How does the OFAC 50 percent rule work?'), /owned 50% or more/);
  assert.match(generalAnswer('certificate', 'Does an EV certificate make a site safer than DV?'), /EV does not make a site safer/);
  assert.match(generalAnswer('payment-number', 'Do US banks use IBAN or SWIFT?'), /US banks do not issue IBANs/);
  assert.match(generalAnswer('registry', 'Where are Delaware companies registered and are directors public?'), /Delaware Division of Corporations/);
  assert.match(generalAnswer('provider', 'Should I use ping or an HTTP check for uptime?'), /monitor a web server with an HTTP or HTTPS request/);
  // two questions in one are both answered
  const two = generalAnswer('links', 'What should I check before approving a purchase order, and what is a blanket purchase order?'); assert.match(two, /Before approving a purchase order/); assert.match(two, /standing order/);
});
test('it is used only when the miner found nothing to check, and never for another subject', () => {
  assert.equal(generalAnswer('dns', 'What is a blanket purchase order?'), null);
  assert.equal(generalAnswer('links', 'PO-1 for USD 500 to Acme, approve'), null);
  const found = { status: 'found', answer: 'TESCO PLC: ACTIVE. Registration number 00445790.' }; assert.equal(withGeneral('registry', 'Which register holds Tesco PLC?', found), found);
  const empty = { status: 'company_missing', answer: 'NOT LOOKED UP: the question names no company, company number or LEI, so there is no register record to read.' };
  assert.match(withGeneral('registry', 'Which register holds Delaware corporations?', empty).answer, /Delaware/); assert.equal(withGeneral('registry', 'Look it up please', empty), empty);
});
test('what an uptime target allows is worked out', () => {
  assert.deepEqual(targetsIn('three nines against 99.95%').map((x) => x.pct), [99.9, 99.95]);
  const a = generalAnswer('sla-terms', "How much downtime per year does 'three nines' allow, and how does that compare with 99.95%?"); assert.match(a, /525\.6 min/); assert.match(a, /262\.8 min/); assert.match(a, /99\.95% allows half what 99\.9% allows/);
  assert.match(generalAnswer('sla-terms', 'How many minutes of downtime does 99.99% allow in a month?'), /4 min 19 s of downtime in a 30-day month \(4\.32 min\)/);
});
test('SEC filing deadlines are counted from the dates in the question', () => {
  assert.match(filingDeadline('The fiscal quarter ended on 30 September 2026 and the company is a large accelerated filer. It filed its 10-Q on 12 November 2026. Was the filing on time?'), /^LATE: filed 12 November 2026, 3 days after the deadline of 9 November 2026/);
  assert.match(filingDeadline('Fiscal year ended 31 December 2025. A non-accelerated filer filed its 10-K on 20 March 2026. On time?'), /^ON TIME: filed 20 March 2026, 11 days before the deadline of 31 March 2026/);
  // day 60 after 31 December 2025 is Sunday 1 March 2026: the deadline moves to Monday
  assert.match(filingDeadline('Year ended 31 December 2025, large accelerated filer. When is the 10-K due?'), /^DEADLINE: 2 March 2026\..*Day 60 is Sunday, 1 March 2026/);
  assert.equal(filingDeadline('Has Tesla filed its latest 10-Q?'), null);
});
test('a question about an earlier day is recognised; a date that only dates an event is not', () => {
  assert.equal(pastAsk('Was Oleg Deripaska on the OFAC SDN list as of 1 January 2019?', now).iso, '2019-01-01');
  assert.equal(pastAsk('What was the A record of github.com on 1 June 2020?', now).say, '1 June 2020');
  assert.equal(pastAsk('Did yahoo.com have a DMARC policy of p=reject in April 2014?', now).say, 'April 2014');
  assert.equal(pastAsk('On 9 December 2021, before Log4Shell was known to be exploited, how would CVE-2021-44228 have ranked?', now).iso, '2021-12-09');
  assert.equal(pastAsk('On 3 March 2026 203.0.113.45 made 1,200 failed SSH logins in 10 minutes. Risk?', now), null);
  assert.equal(pastAsk('The certificate of example.com expires on 1 March 2027. Is it valid?', now), null);
  assert.equal(pastAsk('Is github.com signed with DNSSEC?', now), null);
  const b = withPast('dns', 'What was the A record of github.com on 1 June 2020?', { status: 'found', answer: 'github.com: A: YES, 1 record.' }, now); assert.match(b.answer, /^NOT KNOWN FOR 1 JUNE 2020: DNS keeps no history/); assert.match(b.answer, /today's record, read 2026-12-31\. github\.com: A: YES/);
  const r = withPast('registry', 'Was Carillion plc an active company on 1 January 2018?', { status: 'found', legal_name: 'CARILLION PLC', incorporated: '1999-05-28', active: false, company_status: 'liquidation', answer: 'CARILLION PLC: NOT ACTIVE.' }, now); assert.match(r.answer, /^ON 1 JANUARY 2018: ON THE REGISTER, STATUS THAT DAY NOT CONFIRMED/);
});
test('invoices: payments and credit notes summed, a double posting, a late payment', () => {
  assert.match(sumCase('Invoice total is EUR 8,420.00. The ledger shows payments of EUR 4,000.00 on 3 March and EUR 4,240.00 on 17 March against it. Is it reconciled?').answer, /^EUR 180\.00 IS STILL OUTSTANDING/);
  const c = sumCase('Invoice INV-88 is for GBP 6,000.00. The ledger shows a payment of GBP 6,250.00 and a credit note of GBP 250.00 issued by the supplier. Does it tie out?'); assert.match(c.answer, /^DOES NOT TIE OUT: OVERPAID BY GBP 500\.00/); assert.equal(c.discrepancy, 500);
  assert.match(sumCase('Invoice INV-9 for USD 1,000.00. We paid USD 900.00 and hold a credit note of USD 100.00. Does it tie out?').answer, /^TIES OUT/);
  const d = sumCase('The ledger has invoice INV-7781 for $2,310.00 posted on 2 May and posted again on 9 May. The vendor sent only one invoice. What is wrong and by how much?'); assert.match(d.answer, /^DUPLICATE POSTING: THE LEDGER IS OVERSTATED BY USD 2,310\.00\. INV-7781 for USD 2,310\.00 is in the ledger twice \(2 May and 9 May\)/);
  const l = sumCase('Invoice dated 14 January 2025 for $12,000 on net 30 terms. It was paid in full on 20 February 2025. Was it paid late, and does it reconcile?'); assert.match(l.answer, /^PAID LATE BY 7 DAYS\. Net 30 from the invoice date of 14 January 2025 gives a due date of 13 February 2025/); assert.equal(l.reconciled, true);
  assert.match(sumCase('Invoice dated 1 March 2026 for EUR 900, net 45. Paid EUR 900 on 10 April 2026. Late?').answer, /^PAID ON TIME/);
  // a three-way match is left to the line-by-line check
  assert.equal(sumCase('Invoice: 100 units at $12.50. PO: 100 units at $12.00. Receipt: 95 units. We paid $1,250. Does it reconcile?'), null);
});
test('purchase orders: charges added to the total, a budget, delivery within a number of days', () => {
  const a = orderSums('PO-3310 orders 250 office chairs at AUD 189.00 each plus AUD 1,200 freight, and states a total of AUD 48,450. The budget left on the cost centre is AUD 48,000. Is the total right and can it be approved?'); assert.match(a.answer, /^THE TOTAL IS RIGHT: 250 × AUD 189\.00 = AUD 47,250\.00; AUD 47,250\.00 \+ AUD 1,200\.00 freight = AUD 48,450\.00/); assert.match(a.answer, /Against the budget of AUD 48,000\.00: over it by AUD 450\.00/); assert.equal(a.verified, false);
  assert.match(orderSums('PO-4402: 30 monitors at USD 220 each and USD 150 shipping, total shown USD 6,900. Is the total correct?').answer, /^THE TOTAL IS WRONG: it should be USD 6,750\.00/);
  assert.match(deliveryOnTime('PO-8841 was raised on 3 March 2026 and requires delivery within 45 days. The goods arrived on 20 April 2026. Was delivery on time?').answer, /^NO: DELIVERED 3 DAYS LATE\. 3 March 2026 \+ 45 days = Friday, 17 April 2026/);
  assert.match(deliveryOnTime('Order placed 2026-06-01, delivery within 10 business days. Goods delivered on 2026-06-15. On time?').answer, /^YES: DELIVERED ON TIME/);
  assert.equal(deliveryOnTime('PO-1 for USD 500 dated 3 March 2026. Approve?'), null);
});
test('SLA: nines in words, a second clock range, excluded minutes inside the downtime', () => {
  const a = readQuestion('so basically vendor swears four nines, yeah? thing fell over from 02:14 to 02:21 UTC on the 3rd and again 14:50-14:58 on the 19th, march 2025. they in breach or nah', {}, now); assert.deepEqual(a.facts.down.map((d) => d.minutes), [7, 8]);
  const b = readQuestion('A storage service had three outages in April 2025: 12 minutes, 7 minutes and 9 minutes. 6 of those minutes fell inside an announced maintenance window that the contract excludes. The target is 99.95% for the month. Compliant?', {}, now); assert.equal(b.facts.maint[0].minutes, 6); assert.equal(b.facts.maint[0].inside, true);
  // support hours are not downtime
  assert.deepEqual(readQuestion('Support is staffed 09:00-17:00. Uptime target 99.9%, measured 99.95% in May 2026. Met?', {}, now).facts.down, []);
});
test('certificate dates given as a span; severity by kind of flaw; evidence about an IP address', () => {
  assert.match(statedCert('A certificate is valid from 10 October 2026 to 8 January 2027. Today is 31 December 2026. Is it still valid and how many days are left?', now).answer, /^IN DATE: it ends on 8 January 2027, 8 days after 31 December 2026/);
  assert.equal(usual('unauthenticated SQL injection on the public checkout page').score, 9.8); assert.equal(usual('stored XSS in an internal admin panel').score, 5.4); assert.equal(usual('an outdated jQuery with no known exploit path').score, 3.7); assert.equal(usual('a typo on the pricing page'), null);
  assert.equal(stated('45.155.205.233 requested /wp-login.php 4,000 times in one hour with rotating user agents. How risky is it?')[0][0], 85);
  assert.equal(stated('198.51.100.7 ran a port scan against our gateway. Block it?')[0][0], 60);
  assert.deepEqual(stated('Is 8.8.8.8 safe? It handles 4,000 requests for us every hour.'), []);
});
import { weakIn, rightIn, answerReview } from '../src/secreview.js';
import { readVendor, answerVendor } from '../src/vendor.js';
import { taxForm } from '../src/vendorpacket.js';

test('server settings: old TLS versions and a version banner are findings; current settings are named as right', () => {
  const w = weakIn("Our nginx config has 'ssl_protocols TLSv1 TLSv1.1 TLSv1.2;' and 'server_tokens on;'. Any security problems?"); assert.deepEqual(w.map((x) => [x.severity, x.id]), [['medium', 'CWE-327'], ['low', 'CWE-200']]); assert.match(w[0].title, /RFC 8996/);
  assert.equal(weakIn('Apache: SSLProtocol all +TLSv1 +TLSv1.1 and ServerTokens Full').length, 2);
  assert.equal(weakIn('ssl_protocols SSLv3 TLSv1.2;')[0].severity, 'high');
  const ok = 'ssl_protocols TLSv1.2 TLSv1.3; server_tokens off;'; assert.deepEqual(weakIn(ok), []); assert.equal(rightIn(ok).length, 2);
});
test('a package name the registry does not hold is a warning, not a clean result', async () => {
  const none = async () => [];
  const a = await answerReview({ question: 'Is the npm package zzqx-not-a-real-pkg 1.0.0 safe to install?' }, { ask: none, exists: async () => false, now }); assert.match(a.answer, /^NOT SAFE AS IT IS: 1 finding \(1 high\)\. 1\. High: zzqx-not-a-real-pkg is not on the npm registry/); assert.equal(a.verdict, 'fail');
  const b = await answerReview({ question: 'Is the npm package left-pad 1.3.0 safe to install?' }, { ask: none, exists: async () => true, now }); assert.equal(b.verdict, 'pass');
  // the registry not answering changes nothing
  const c = await answerReview({ question: 'Is the npm package left-pad 1.3.0 safe to install?' }, { ask: none, exists: async () => null, now }); assert.equal(c.verdict, 'pass');
});
test('supplier names keep accented letters; a tax number in no issued form is named', () => {
  assert.equal(readVendor({ question: 'Check vendor Lumière SARL, VAT FR12.' }).vendor, 'Lumière SARL');
  assert.equal(readVendor({ question: 'Is Ørsted A/S a legitimate vendor?' }).vendor, 'Ørsted A/S');
  assert.match(readVendor({ question: 'Verify supplier Škoda Auto a.s. before we pay.' }).vendor, /^Škoda Auto/);
  assert.equal(readVendor({ question: 'Verify the vendor before we pay them.' }).vendor, '');
  assert.match(taxForm('DE12345', 'VAT'), /not in the form of a DE VAT number \(DE and 9 digits\)/); assert.equal(taxForm('DE811569869', 'VAT'), null);
});
import { answerDns } from '../src/dnscert.js';
import { answerMail, lookalike } from '../src/mailsec.js';
import { index as indexLists, family as sanctionFamily, answerScreen } from '../src/sanctions.js';
import { readAsk as readRegistryAsk } from '../src/registry.js';
import { interco, splitQuota } from '../src/pocheck.js';

test('DNS: a second host in a yes-or-no question is held against the record, with its MX priority', async () => {
  const Z = { 'a.com MX': ['10 mx.a.com', '20 backup.mx.a.com'], 'a.com A': ['1.2.3.4'] }, at = async (who, name, type) => ({ status: 0, ad: false, chain: [], soa: 'a.com', rows: (Z[`${name} ${type}`] || []).map((data) => ({ type, data, ttl: 300 })) }), ask = (question) => answerDns({ question }, { at });
  assert.match((await ask('Is the MX of a.com mx.a.com at priority 10?')).answer, /^YES, mx\.a\.com is an MX of a\.com at priority 10\./);
  assert.match((await ask('Is mx.a.com the MX of a.com at priority 20?')).answer, /^PARTLY: mx\.a\.com is an MX of a\.com, but at priority 10, not 20\./);
  // the looked-up name is taken out as a whole host only, so a value that ends in it is still read
  assert.match((await ask('Is backup.mx.a.com an MX for a.com?')).answer, /^YES, a\.com answers with backup\.mx\.a\.com\./);
  const no = await ask('Is aspmx.l.google.com an MX for a.com?'); assert.match(no.answer, /^NO, a\.com does not answer with aspmx\.l\.google\.com now\./); assert.equal(no.status, 'differs');
  // no second value: the plain lookup, unchanged
  assert.match((await ask('What are the MX records of a.com?')).answer, /^a\.com: MX: YES, 2 records/);
});
test('email: "hard fail?" is answered on how the SPF record ends', async () => {
  const ZONE = { 'soft.com TXT': ['v=spf1 ip4:1.2.3.4 ~all'], 'hard.com TXT': ['v=spf1 ip4:1.2.3.4 -all'], '_dmarc.soft.com TXT': ['v=DMARC1; p=reject'], '_dmarc.hard.com TXT': ['v=DMARC1; p=reject'] }, look = async (n, t) => ({ status: 0, rows: ZONE[`${n} ${t}`] || [] }), mail = (question) => answerMail({ question }, { look });
  assert.match((await mail('Does soft.com publish a hard fail SPF record?')).answer, /^NO: the SPF record of soft\.com ends in ~all, a soft fail, not a hard fail \(-all\)\./);
  assert.match((await mail('Does hard.com end its SPF in -all?')).answer, /^YES: the SPF record of hard\.com ends in -all, a hard fail\./);
  assert.match((await mail('Does soft.com have SPF?')).answer, /^SPF: YES\./);
});
test('a punycode name is decoded and the name it copies is given; an ordinary accented name is not called a copy', () => {
  const a = lookalike('xn--pple-43d.com'); assert.equal(a.brand, 'apple'); assert.match(a.how, /shows in a browser as аpple\.com.*to pass for apple/);
  const m = lookalike('xn--mnchen-3ya.de'); assert.equal(m.brand, undefined); assert.equal(m.plainIdn, true); assert.match(m.how, /shows as münchen\.de/);
  assert.equal(lookalike('apple.com'), null);
});

test('filings: statutory filings and their systems outside the SEC are explained, and a named company is still looked up', () => {
  const f = generalAnswer('filings', 'What is the FGTS and who operates it?'); assert.match(f, /^FGTS \(Fundo de Garantia do Tempo de Serviço\) is Brazil's severance guarantee fund/); assert.match(f, /Caixa Econômica Federal operates it/);
  assert.match(generalAnswer('filings', 'Which filings does a Brazilian listed company make with the CVM?'), /DFP \(annual financial statements\), the ITR/);
  assert.match(generalAnswer('filings', 'When are accounts due at Companies House?'), /^Companies House is the UK registrar/);
  assert.match(generalAnswer('filings', 'What is the deadline for a 10-Q?'), /^SEC deadlines/);
  assert.equal(generalAnswer('filings', 'Has Tesla filed its latest 10-Q?'), null);
  const found = { status: 'found', answer: 'Yes: Tesla, Inc. (TSLA) filed its 10-Q.' }; assert.equal(withGeneral('filings', 'What is in the latest EDGAR filing of Tesla?', found), found);
  const none = { status: 'company_not_found', entity: 'FGTS', answer: 'No company matching "FGTS" is listed on SEC EDGAR, so its filings could not be checked.' }; assert.equal(withGeneral('filings', 'What is the FGTS and who operates it?', none).status, 'explained');
});

test('a secret made with an ordinary random generator is named as predictable randomness, with how it is used', () => {
  const code = 'A password-reset email contains a link carrying the token generated below.\n\nimport random, string, time\n\ndef new_reset_token():\n random.seed(int(time.time()))\n return "".join(random.choice(string.ascii_letters + string.digits) for _ in range(24))';
  const w = weakIn(code); assert.equal(w.length, 1); assert.equal(w[0].severity, 'high'); assert.equal(w[0].id, 'CWE-338');
  assert.match(w[0].title, /^predictable randomness \(a weak random number generator\): the password-reset token .*seeded with the clock.*take over the account/); assert.match(w[0].fix, /secrets\.token_urlsafe/);
  assert.match(weakIn("const sessionToken = Math.random().toString(36)")[0].title, /the session token is made with/);
  // no secret in sight, or a proper source: nothing is raised
  assert.deepEqual(weakIn("def pick_color(): return random.choice(['red','green'])"), []); assert.deepEqual(weakIn('import secrets; reset_token = secrets.token_urlsafe(32)'), []);
});
test('email: "does DMARC actually stop forged mail" is answered on the policy; a remark that the domain receives mail asks nothing', async () => {
  const ZONE = { '_dmarc.none.org TXT': ['v=DMARC1; p=none; rua=mailto:a@none.org'], '_dmarc.rej.org TXT': ['v=DMARC1; p=reject'], 'none.org MX': ['1 aspmx.l.google.com.'], 'rej.org MX': ['1 aspmx.l.google.com.'] }, look = async (n, t) => ({ status: 0, rows: ZONE[`${n} ${t}`] || [] }), mail = (question) => answerMail({ question }, { look });
  const a = await mail('Admissions fraud case: none.org has a DMARC record. Does it actually stop forged mail? The domain is live and receives mail.'); assert.match(a.answer, /^NO: the DMARC record of none\.org is p=none, which asks receivers to take no action/); assert.doesNotMatch(a.answer, /IS RECEIVED BY/);
  assert.match((await mail('Does the DMARC record of rej.org stop spoofed mail?')).answer, /^YES: the DMARC record of rej\.org is p=reject/);
  assert.match((await mail('Who receives mail for rej.org?')).answer, /^MAIL FOR rej\.org IS RECEIVED BY Google Workspace/);
  assert.match((await mail('Does rej.org have a DMARC record?')).answer, /^DMARC: YES\./);
});

test('sanctions: an unlisted company named in the pattern of one designated group gets an ownership caution and stays a no-match', async () => {
  const mk = (id, n, p, t = 'entity') => ({ id, k: 'ofac', l: 'US OFAC SDN list', t, n: [n], w: [], x: [], p }), ix = indexLists([...['VANGUARD DEVELOPMENT CO. LTD.', 'HORTICULTURE DEVELOPMENT CO. LTD.', 'BANK PLC.', 'HOLDING GROUP', 'TIMES PLAZA CO. LTD.', 'REAL ESTATE INVESTMENT CO. LTD.'].map((x, i) => mk(String(100 + i), `PRINCE ${x}`, 'TCO')), mk('200', 'NATIONAL OIL CO', 'IRAN'), mk('201', 'NATIONAL BANK OF X', 'SYRIA'), mk('202', 'NATIONAL SHIPPING LTD', 'RUSSIA-EO14024'), mk('203', 'NATIONAL STEEL LTD', 'DPRK'), mk('204', 'NATIONAL AIR LTD', 'SDGT')], { ofac: { read: '2026-12-31' } });
  const f = sanctionFamily(ix, 'Prince Bluefield Development Co. Ltd.'); assert.equal(f.listed, 6); assert.equal(f.programme, 'TCO'); assert.match(f.examples[0], /DEVELOPMENT/);
  const a = await answerScreen({ question: 'Legal wants a yes or no: is Prince Bluefield Development Co. Ltd. sanctioned?' }, { ix }); assert.equal(a.status, 'no_match'); assert.equal(a.matched, false); assert.match(a.answer, /^NO MATCH: .*CHECK WHO OWNS IT BEFORE CLEARING: 6 listed companies have names that begin with "Prince".*50 Percent Rule/);
  // a common first word spread over many programmes, a person-like name and a listed name itself get no such caution
  assert.equal(sanctionFamily(ix, 'National Widgets Ltd'), null); assert.doesNotMatch((await answerScreen({ question: 'Is Prince Albert sanctioned?' }, { ix })).answer, /CHECK WHO OWNS/);
  assert.equal((await answerScreen({ question: 'Is Prince Bank Plc sanctioned?' }, { ix })).status, 'match');
});

test('registry: a label in front of a number ("Business ID 0197067-4") is not taken as the company name', () => {
  const a = readRegistryAsk({ company: 'Business ID 0197067-4', jurisdiction: 'Finnish', question: 'Check Finnish PRH YTJ register for Business ID 0197067-4 as of 2026-12-19: current registered name, registration date, company form, and registry status code.' });
  assert.equal(a.name, ''); assert.equal(a.no, '0197067-4'); assert.equal(a.land, 'FI');
  assert.equal(readRegistryAsk({ company: 'Company number 00445790', question: 'Who is UK company number 00445790?' }).name, '');
  // real names keep their place, also when they begin with a label word
  assert.equal(readRegistryAsk({ company: 'Nokia Oyj', question: 'Is Nokia Oyj, Business ID 0112038-9, active?' }).name, 'Nokia Oyj'); assert.equal(readRegistryAsk({ company: 'Business Objects SA', question: 'Is Business Objects SA registered in France?' }).name, 'Business Objects SA');
});
test('purchase order between two companies of one group: the cost base is worked out and the internal records are named as what to check', () => {
  const s = interco('Intercompany PO; Total PO Value = €2,400,000.00; Stated Transfer Price Mechanism = Cost-Plus 8.5%. Verify it complies with the Master Intercompany Services Agreement (MISA), OECD Transfer Pricing Guidelines and SAP intercompany pricing condition ZT01.', 2400000, 'EUR');
  assert.match(s, /cost base of EUR 2,211,981\.57 and a mark-up of EUR 188,018\.43/); assert.match(s, /agreement \(MISA\)/); assert.match(s, /condition ZT01/); assert.match(s, /OECD Transfer Pricing Guidelines/);
  assert.equal(interco('Verify PO 4500012345 for 40 laptops at USD 900 each', 36000, 'USD'), '');
});

test('vendor: "should we pay?" gets its yes or no first, and a plain check keeps its wording', async () => {
  const deps = { fetcher: async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }), sanctions: async () => ({ matched: false, status: 'no_match', answer: 'NO MATCH', lists: ['US OFAC'] }), register: null };
  const a = await answerVendor({ question: 'Should AP pay this invoice from Acme Tools GmbH? VAT DE000000000.', vendor: 'Acme Tools GmbH', vat_number: 'DE000000000' }, deps), b = await answerVendor({ question: 'Verify vendor Acme Tools GmbH, VAT DE000000000.', vendor: 'Acme Tools GmbH', vat_number: 'DE000000000' }, deps);
  assert.match(a.answer, /^(?:NO, DO NOT PAY YET\. |NOT YET\. |YES on these checks\. )/); assert.doesNotMatch(b.answer, /^(?:NO, DO NOT PAY YET|NOT YET\.|YES on these checks)/);
});

test('triage: a system named for the whole list is read, and a phone-system finding on a server goes last until confirmed', async () => {
  assert.equal(sharedHost('Cloud posture scan returned A (7.5), B (10.0) inside admin control plane VM. Order them.'), 'admin control plane VM'); assert.equal(sharedHost('Our scanner on the database server lists two findings'), 'database server'); assert.equal(sharedHost('Rank these for a client in the retail sector.'), null);
  const t = 'Cloud posture scan returned n/a/CVE-2023-44487 (7.5), iOS and iPadOS/CVE-2025-24085 (10.0), NetScaler ADC/CVE-2023-4966 (9.4) inside admin control plane VM. Order them.';
  assert.equal(handheld(t, 'CVE-2025-24085'), 'iOS and iPadOS'); assert.equal(handheld(t, 'CVE-2023-4966'), null); assert.equal(handheld(t, 'CVE-2023-44487'), null);
  assert.equal(handheld('lists Android/CVE-2024-36971 and CVE-2021-44228', 'CVE-2021-44228'), null); assert.equal(handheld('lists Android/CVE-2024-36971 and CVE-2021-44228', 'CVE-2024-36971'), 'Android');
  const rec = (id, cvss, added, ransom = false) => ({ id, cvss, by: 'NVD', version: '3.1', text: `${id} text`, epss: 0.5, epssRead: true, at: Date.parse('2026-12-31') }), kev = { day: '2026-12-31', of: { 'CVE-2023-44487': { added: '2023-10-10', due: '2023-10-31', name: 'IETF HTTP/2' }, 'CVE-2025-24085': { added: '2025-01-29', due: '2025-02-19', name: 'Apple Multiple Products' }, 'CVE-2023-4966': { added: '2023-10-18', due: '2023-11-08', ransom: true, name: 'Citrix NetScaler ADC and NetScaler Gateway' } } };
  const a = await answerTriage({ question: t }, { fetchRecords: async (ids) => ({ out: new Map(ids.map((id) => [id, { ...rec(id, id === 'CVE-2025-24085' ? 10 : 7.5), state: 'published' }])), miss: [] }), fetchKev: async () => kev, fetchFlaws: async () => [], now: new Date('2026-12-31T12:00:00Z') });
  assert.equal(a.status, 'ranked'); { assert.equal(a.order.at(-1), 'CVE-2025-24085'); assert.equal(a.order[0], 'CVE-2023-4966'); assert.match(a.answer, /filed under iOS and iPadOS, which does not run on an admin control plane VM/); assert.match(a.answer, /All 3 are reported on the same system, the admin control plane VM/); }
});

test('invoice in another currency: the realised exchange gain or loss and the postings are worked out, and every stated conversion is recomputed', () => {
  const a = fxCase('Reconcile dual-currency ERP booking: PO-ABB-2026-114 issued in CHF for CHF 60,000.00 (booked in ERP at corporate peg CHF/EUR 1.0500 = €57,142.86). Customs Import Bill of Entry BOE-DE-9921 records customs valuation at official European Central Bank (ECB) rate CHF/EUR 1.0420 = €57,581.57, assessing €10,940.50 import VAT paid at border. Swiss Vendor Invoice INV-ABB-772 bills CHF 60,000.00. Commercial bank spot settlement rate on payment date is CHF/EUR 1.0380 = €57,803.47. Calculate exact ERP ledger postings and realized FX gain/loss.');
  assert.equal(a.status, 'fx_worked'); assert.equal(a.reconciled, true); assert.equal(a.discrepancy, 660.61); assert.deepEqual(a.fx_result, { kind: 'loss', amount: 660.61, currency: 'EUR' });
  assert.match(a.answer, /^REALISED FX LOSS: EUR 660\.61\./); assert.match(a.answer, /debit accounts payable EUR 57,142\.86, debit realised FX loss EUR 660\.61, credit bank EUR 57,803\.47/); assert.match(a.answer, /EUR 10,940\.50 is 19\.0% of it/); assert.equal(a.postings.length, 3);
  // money owed to us: more received than booked is a gain
  const g = fxCase('We invoiced a US customer USD 100,000.00, booked at EUR/USD 1.1000 = €90,909.09; the customer paid when the spot rate on payment date was EUR/USD 1.0800 = €92,592.59. What is the realized FX gain or loss and the journal entries?'); assert.equal(g.fx_result.kind, 'gain'); assert.equal(g.discrepancy, 1683.5); assert.equal(g.reconciled, true);
  // a stated conversion that is wrong is named
  const w = fxCase('Vendor invoice CHF 60,000.00 booked in ERP at peg CHF/EUR 1.0500 = €57,000.00; settled at spot rate 1.0380 = €57,803.47. Realised exchange difference?'); assert.equal(w.reconciled, false); assert.match(w.answer, /DOES NOT COMPUTE: CHF 60,000\.00 \/ 1\.0500 = EUR 57,142\.86, not the EUR 57,000\.00 stated/);
  // one rate only: the conversion is checked and no gain or loss is made up
  const one = fxCase('Invoice USD 20,000.00 was converted at the exchange rate 0.9100 = EUR 18,500.00. Is there a difference?'); assert.equal(one.status, 'mismatch'); assert.equal(one.discrepancy, 300); assert.match(one.answer, /USD 20,000\.00 × 0\.9100 = EUR 18,200\.00, not the EUR 18,500\.00 stated/);
  // no rate, or no question about exchange: left to the ordinary comparison
  assert.equal(fxCase('Invoice INV-1 total EUR 1,200.00, PO total EUR 1,200.00. Any difference?'), null); assert.equal(fxCase('Invoice INV-9 bills USD 10,000.00; ledger entry shows USD 10,000.00 posted. Exchange rate was 1.1000. Is there a loss?'), null);
});

test('invoice: the net payout after the payer\'s deductions is worked out, in the number format of the question', () => {
  const a = netCase('Reconcile Running Account Bill #08: Certified Work Done = INR 85,00,000. Contract terms mandate: (1) 5% Retention Money deduction; (2) 10% Mobilization Advance recovery until fully amortized; (3) Statutory TDS under Section 194C @ 2%; (4) GST TDS under CGST/SGST @ 2% (contract value > INR 2.5 Lakhs). Subcontractor Tax Invoice INV-LT-08 bills gross certified amount INR 85,00,000 + 18% GST (INR 15,30,000) = INR 1,00,30,000, without displaying contractual deductions on invoice face. Calculate exact statutory net disbursement.');
  assert.equal(a.net_payable, 8415000); assert.equal(a.gross_invoice, 10030000); assert.equal(a.discrepancy, 1615000); assert.equal(a.deductions.length, 4); assert.equal(a.reconciled, true);
  assert.match(a.answer, /^NET DISBURSEMENT: INR 84,15,000\./); assert.match(a.answer, /INR 1,00,30,000 − INR 16,15,000 = INR 84,15,000/);
  const b = netCase('Contractor invoice INV-22 bills USD 200,000.00 + 10% VAT (USD 21,000.00) = USD 221,000.00. Contract: 10% retention; 5% withholding tax. What is the net payment to the contractor?'); assert.equal(b.net_payable, 190000); assert.equal(b.reconciled, false); assert.match(b.answer, /DOES NOT COMPUTE: 10% of USD 200,000\.00 is USD 20,000\.00, not the USD 21,000\.00 stated/);
  assert.equal(netCase('Three-way match. PO-4100: 20 x bolts @ $3.25, tax 10%. Invoice total $71.50. Net amount payable?'), null);
});
test('invoice: a subscription billed from before it was switched on gives the months and money billed without service and the corrected schedule', () => {
  const a = termCase('PO includes (1) Hardware: 12x switches @ $3,800.00 = $45,600.00; (2) Software: 12x 3-Year DNA Premier Subscriptions @ $1,800.00 = $21,600.00; Total PO = $67,200.00. All 12 switches received on Oct 1, 2026. The portal confirms DNA subscription licenses activated on Nov 1, 2026. Vendor Invoice INV-CSCO-9020 bills $67,200.00 with software billing start date backdated to Oct 1, 2026. Reconcile the software amortization schedule.');
  assert.equal(a.monthly_charge, 600); assert.equal(a.term_months, 36); assert.equal(a.discrepancy, 600); assert.equal(a.reconciled, false);
  assert.match(a.answer, /1 MONTH, USD 600\.00, IS BILLED BEFORE THE SERVICE EXISTED/); assert.match(a.answer, /Correct schedule: 1 November 2026 to 31 October 2029, USD 600\.00 a month \(2026: 2 months USD 1,200\.00; 2027: 12 months USD 7,200\.00; 2028: 12 months USD 7,200\.00; 2029: 10 months USD 6,000\.00\)/);
  const same = termCase('Subscription invoice INV-5: 12-month licence = USD 1,200.00, activated on 1 Jan 2026, billing start date 1 Jan 2026. Does the schedule reconcile?'); assert.equal(same.reconciled, true); assert.match(same.answer, /^THE SCHEDULE RECONCILES/);
  assert.equal(termCase('Invoice INV-1 total EUR 1,200.00, PO total EUR 1,200.00. Any difference?'), null);
});

test('purchase orders split under an approval limit, with a ceiling: the sums are set against both', () => {
  const t = 'Audit ERP Purchase Order PO-2026-99204: Vendor = V-20811 (Kamdhenu Ispat Ltd, Approved Quota Ceiling for Q3 = INR 1,50,00,000; YTD Q3 Utilized prior to today = INR 1,20,00,000). On 2026-11-03 within a 14-minute window, buyer ID USR-409 created PO-2026-99203 for INR 24,50,000 and PO-2026-99204 for INR 24,80,000 (Combined = INR 49,30,000) under the same WBS element, each approved solely by the Level-1 Procurement Manager (DOA limit = INR 25,00,000 per PO).';
  const a = splitQuota(t, 'PO-2026-99204'); assert.equal(a.amount, 2480000); assert.equal(a.currency, 'INR'); assert.equal(a.ok, undefined);
  assert.match(a.answer, /^NOT VERIFIED: PO-2026-99204 is part of a split order, and it breaks the ceiling\./); assert.match(a.answer, /together they come to INR 49,30,000, INR 24,30,000 over that limit/); assert.match(a.answer, /PO-2026-99204 then goes INR 19,30,000 over the ceiling \(INR 1,69,30,000 against INR 1,50,00,000\)/); assert.match(a.answer, /by the same buyer \(USR-409\), within 14 minutes, under the same WBS element/);
  // two orders that stay inside the limit together are not a split
  const ok = splitQuota('PO-771 for USD 4,000 and PO-772 for USD 3,000 were raised on the same day. The approval limit is USD 10,000 per order. Can PO-772 be released?', 'PO-772'); assert.equal(ok.ok, true); assert.equal(ok.amount, 3000); assert.match(ok.answer, /come to USD 7,000 together, still inside that limit/);
  // one order, or no limit: nothing to add up
  assert.equal(splitQuota('PO-771 for USD 9,800. The approval limit is USD 10,000 per order.', 'PO-771'), null); assert.equal(splitQuota('PO-771 for USD 9,800 and PO-772 for USD 9,900 were raised on the same day.', 'PO-772'), null);
});

test('sanctions: a Solana address called a wallet is screened as a wallet, a list-age question is explained, and the owner note stays with companies', async () => {
  const ix = indexLists([{ id: '1', k: 'ofac', l: 'US OFAC SDN list', t: 'entity', n: ['ACME BLOCKED LLC'], w: [], x: [], p: 'TEST' }], { ofac: { read: '2026-12-31' } });
  const w = await answerScreen({ name: 'BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG', question: 'Is the crypto wallet BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG on the OFAC list?' }, { ix }); assert.match(w.answer, /^NO MATCH: wallet BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG is not printed on any of the lists/);
  const p = await answerScreen({ name: 'Elon Musk', question: 'Screen this name: Elon Musk' }, { ix }); assert.doesNotMatch(p.answer, /blocked through its owners/);
  const c = await answerScreen({ name: 'Example Holdings Ltd', question: 'Is Example Holdings Ltd on the OFAC list?' }, { ix }); assert.match(c.answer, /blocked through its owners/);
  assert.match(generalAnswer('sanctions', 'A screening vendor updates its local SDN cache only once every 30 days. Why is a 30-day lag unacceptable for active financial institutions?'), /^A sanctions designation takes effect the moment it is published/);
});
