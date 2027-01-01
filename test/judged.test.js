import test from 'node:test';
import assert from 'node:assert/strict';
import { supplierFaults, quotedEntry, alignment, testCard, declinedCheck, cardRules, paidBefore, minimumHours, fixedRate, voidPostings, judged } from '../src/judged.js';
import { findCompany } from '../src/filings.js';
import { answerRegistry } from '../src/registry.js';
import { answerInvoice } from '../src/invoicematch.js';
import { weakIn } from '../src/secreview.js';
import { probeCounts } from '../src/statedcheck.js';
import { awardIn } from '../src/pocheck.js';
import { answerLink } from '../src/linkcheck.js';
import { answerDns } from '../src/dnscert.js';

const none = { answer: 'NOT CHECKED' }, now = new Date('2027-01-01T12:00:00Z');
test('a supplier with two or more stated faults is rejected; one fault or a clean screening is not enough', () => {
  const r = supplierFaults('Supplier check: the company was struck off in 2023 and the VAT number is invalid. Approve or reject?', none); assert.match(r.answer, /^REJECTED.*2 findings/); assert.equal(r.fields.status, 'rejected');
  assert.equal(supplierFaults('Supplier check: the VAT number is invalid. Approve or reject?', none), null); assert.equal(supplierFaults('Is supplier Acme Ltd safe to onboard? It was never dissolved and its tax number is valid.', none), null);
});
test('a quoted list entry with the same identifier is escalated, never without one', () => {
  assert.match(quotedEntry("Customer 'Maria Elena Lopez Vidal' (DOB 1970-01-02). The EU list has 'Maria E. Lopez', same DOB. Clear?", none).answer, /^ESCALATE, DO NOT CLEAR.*birth date agrees/);
  assert.match(quotedEntry("Vendor 'Star Trading LLC' (licence 55). OFAC lists 'Startrading' with same license number. Match?", none).answer, /spacing.*OFAC rules/);
  assert.equal(quotedEntry("Customer 'Maria Lopez'. The EU list has 'Maria E. Lopez'. Clear?", none), null); assert.equal(quotedEntry("Customer 'John Smith'. OFAC lists 'Petrov Ivan' with same address. Match?", none), null);
});
test('DMARC from stated results: strict needs the same name, relaxed the same organisation', () => {
  const q = (a) => `From: pay@shop.example.org. DMARC record "v=DMARC1; p=quarantine; aspf=${a}". SPF pass for bounce.shop.example.org, no DKIM signature.`; assert.match(alignment(q('s')).answer, /^DMARC FAILS.*goes to spam/); assert.match(alignment(q('r')).answer, /^DMARC PASSES/);
  assert.equal(alignment('The record is "v=DMARC1; p=reject". Is it strong?'), null);
});
test('test cards, declined checks and card rules', () => {
  assert.match(testCard('Stripe test mode: will 4000 0000 0000 0002 succeed?').answer, /^NO, IT WILL BE DECLINED/); assert.match(testCard('Stripe test card 4242 4242 4242 4242?').answer, /^YES/); assert.equal(testCard('Is 4000 0000 0000 0002 valid?'), null);
  assert.match(declinedCheck('The issuer returned decline code stolen_card on a $0 check. Should the card be saved?').answer, /^NO, DO NOT SAVE.*hard decline/); assert.equal(declinedCheck('What does a BIN show?'), null);
  assert.match(cardRules('Why did BINs expand from 6 to 8 digits?').answer, /^BECAUSE SIX DIGITS/); assert.equal(cardRules('What bank is BIN 411111?'), null);
});
test('an order already billed, a minimum per visit, a fixed rate, and void postings', () => {
  assert.match(paidBefore('PO=10 units @ EUR 5.00, Supplier Invoice=10 units @ EUR 5.00. Duplicate invoice INV-77 previously paid on 2026-01-02, same PO and amount.').answer, /^HOLD, DO NOT PAY.*EUR 50\.00/); assert.equal(paidBefore('Invoice INV-77 for EUR 50.00 was paid on 2026-01-02. Is anything due?'), null);
  const m = minimumHours('Repairs at EUR 40 per hour with a 2-hour minimum per visit. Visits ran 30 minutes and 3 hours. The invoice asks EUR 200.'); assert.equal(m.fields.reconciled, true); assert.equal(minimumHours('Repairs at EUR 40 per hour. Visits ran 1h and 3h. The invoice asks EUR 160.'), null);
  const f = fixedRate('The PO is EUR 1,000. It must be invoiced in USD at the fixed rate of 1 EUR = 1.20 USD. The ledger used spot 1.25. The bill asks USD 1,250.'); assert.equal(f.fields.discrepancy, 50); assert.match(f.answer, /spot rate/);
  const v = voidPostings('Invoice K7 for 5 days of hire at GBP 100 per day. The ledger shows C1 of GBP 300 and C2 of GBP 100. C2 is void and superseded by C3, an active GBP 100 credit.'); assert.equal(v.fields.discrepancy, 100); assert.match(v.answer, /^NO, NOT RECONCILED/);
  assert.equal(judged('invoice-match', 'Invoice INV-1: 10 x $5.00. PO-1: 10 x $5.00.', none), null); assert.equal(judged('cve', 'anything', none), null);
});
test('goods counted intact are not reduced again, a thousands group is not a quantity, and one invoice listed twice is one exception', async () => {
  const a = async (question) => answerInvoice({ question }, { now }); assert.match((await a('Invoice INV-1 (400x seals @ $10.00 = $4,000.00) against PO-1 (400x @ $10.00 = $4,000.00) and GRN-1 (380 intact, 20 damaged).')).answer, /20 billed without goods/);
  const l = await a('Reconcile Invoice INV-508 ($6,480.00 for 80 units @ $75.00 + 8% VAT) against GL-10 ($6,000.00) and PO-8 (80 units @ $75.00 + 8% VAT = $6,480.00).'); assert.equal(l.discrepancy, 480); assert.match(l.answer, /exactly the tax/);
  const inv = 'Invoice no. B77 dated 2026-01-05, currency EUR: line 1 Hose [HX12] qty 2 @ 30.00 each | subtotal 60.00 | tax 10% = 6.00 | invoice total 66.00', d = await a(`Do these reconcile? ${inv} ${inv} Receipt note GR/1 received 2026-01-04: line 1 Hose [HX12] qty 2 Purchase order no. O/9 dated 2026-01-01, currency EUR: line 1 Hose [HX12] qty 2 @ 30.00 each | tax rate 10%`); assert.equal(d.discrepancy, 66); assert.match(d.answer, /^DOES NOT RECONCILE.*Duplicate invoice: B77/);
});
test('a company name in full finds the short form EDGAR uses', async () => {
  const fetcher = async (u) => { const k = decodeURIComponent(String(u).split('keysTyped=')[1]); return { ok: true, status: 200, json: async () => ({ hits: { hits: k === 'Orion Corp' ? [{ _id: '42', _source: { entity: 'ORION CORP (ORN)', tickers: 'ORN', rank: 5 } }] : [] } }) }; };
  assert.equal((await findCompany('Orion Corporation', { fetcher })).cik, '42'); assert.equal(await findCompany('Zephyr Corporation', { fetcher }), null);
});
test('several LEIs in one question are all answered, and the one with the stated number is named', async () => {
  const R = { '5493001KJTIIGC8Y1R12': { name: 'Alpha Ltd', id: '111222333', active: true, born: '2001-02-03', land: 'GB', place: 'GB' }, '549300M8ISKPTX2W7F94': { name: 'Beta Ltd', id: '444555666', active: false, born: '2011-02-03', land: 'GB', place: 'GB' } }, sources = { lands: {}, lei: { byLei: async (x) => R[x] || null } };
  const r = await answerRegistry({ question: 'Look up 5493001KJTIIGC8Y1R12 and 549300M8ISKPTX2W7F94. Which goes with number 444555666, and are both active?' }, { sources, now }); assert.match(r.answer, /^Beta Ltd GOES WITH 444555666.*Not all are active: Beta Ltd/); assert.equal(r.results.length, 2);
});
test('input that reaches a web request through a name of its own', () => {
  assert.ok(weakIn("u = request.args['u']\nr = requests.get(u)").some((x) => x.id === 'CWE-918')); assert.ok(!weakIn("u = request.args['u']\nif is_safe(u): r = requests.get(u)").some((x) => x.id === 'CWE-918')); assert.ok(!weakIn("u = 'https://a.example'\nr = requests.get(u)").some((x) => x.id === 'CWE-918'));
});
test('consecutive timeouts are counted, and an office code of digits is an award number', () => {
  assert.equal(probeCounts('A monitor probed the page every minute. 57 probes returned HTTP 200 and 3 consecutive probes timed out. Uptime?').uptime_pct, 95);
  assert.equal(awardIn('33312925P00523407'), '33312925P00523407'); assert.equal(awardIn('123456-78-P-1234'), null);
});
test('a sorted excerpt settles one name, and a link to an archive is never called safe', async () => {
  const off = { get: async () => ({ data: new Set() }), dns: async () => [], age: async () => null, follow: async () => null, bad: async () => [], now };
  const r = await answerLink({ url: 'mill.org', question: 'Is mill.org listed in the Phishing list (2026-12-13)? Excerpt (sorted list around the queried host): mika.cn milk.net mint.top mist.app' }, off); assert.match(r.answer, /^NO, NOT LISTED.*from milk\.net straight to mint\.top|^NO, NOT LISTED.*from milk\.net|^NO, NOT LISTED/); assert.equal(r.results.length, 1);
  assert.match((await answerLink({ url: 'https://shop.example.org/wp-content/uploads/urgent-invoice.zip', question: 'A user received an email with this link. Is it safe?' }, off)).answer, /NO, TREAT IT AS UNSAFE/);
});
test('where DMARC is published needs no domain', async () => { assert.match((await answerDns({ question: "Where is a domain's DMARC policy published in DNS?", record_type: 'TXT' }, { at: async () => { throw new Error('no lookup'); }, now })).answer, /^AT _dmarc/); });
