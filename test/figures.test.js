import test from 'node:test';
import assert from 'node:assert/strict';
import { upFromCounts, upAndTime, meanLength, paymentsAgainst, paidTwice, taxCheck, lineDiscount, ledgerGap, feeShort, walletCovers, eightKDue, einPrefix, lastWord, notHeldPage } from '../src/figures.js';
import { orderAgainst, supplierOf } from '../src/orderagainst.js';
import { answerRisk } from '../src/payrisk.js';
import { answerDelivery } from '../src/delivery.js';
import { weigh } from '../src/triage.js';

const now = new Date('2027-01-01T12:00:00Z');
test('uptime from counts, from a length of time, and as an allowance', () => {
  assert.match(upFromCounts('The server was up 718 hours out of 720. Does it meet 99.9%?').answer, /^99\.722% UPTIME.*does NOT meet the 99\.9%/); assert.match(upFromCounts('12 of 1,440 pings timed out').answer, /^99\.167% AVAILABILITY/); assert.equal(upFromCounts('4 of 5 tickets were late'), null);
  const b = upAndTime('three nines promised, we were dark 1h 10m in Feb 2027 - breach?', now); assert.equal(b.fields.compliant, false); assert.match(b.answer, /99\.8264%.*40\.32 min/); assert.match(upAndTime('99.2% for a 30-day month. How many minutes of downtime is that?', now).answer, /345\.6 min/);
});
test('mean length of outages, MTBF and availability', () => { assert.match(meanLength('three outages lasting 14, 38 and 95 minutes: mean time to recovery?').answer, /^MEAN TIME TO RECOVERY \(MTTR\) 49 min/); assert.match(meanLength('Outages of 1h 20m, 45 min and 2 hours. Average length?').answer, /81\.7 min/); assert.match(meanLength('MTBF is 500 hours and MTTR is 2 hours. Availability?').answer, /99\.6016%/); });
test('payments, tax, discount, ledger and fee', () => {
  assert.equal(paymentsAgainst('Payments of 1,250.00, 980.50 and 2,310.75 against invoices totalling 4,541.25. Does it reconcile?').fields.reconciled, true); assert.match(paymentsAgainst('We paid 300, 450 and 200 on a bill of 1,000 dollars').answer, /^NO, USD 50\.00 IS STILL OPEN/);
  assert.match(paidTwice('Invoice 7781 for 3,400 euros was paid on 3 March and again on 17 March.').answer, /^DUPLICATE PAYMENT.*EUR 3,400\.00/); assert.equal(paidTwice('Invoice 7781 for 3,400 euros was paid on 3 March.'), null);
  assert.match(taxCheck('inv says 19% vat on 2,150 net = 2,580.50 gross. legit?').answer, /2,558\.50.*22\.00 too much/); assert.equal(taxCheck('Net 800, VAT 20% 160, total 960. Correct?').fields.reconciled, true); assert.equal(taxCheck('Can a buyer approve 10 chairs at $200 each plus 8% tax with a $2,100 limit?'), null);
  assert.match(lineDiscount('9 items at 100.00 each, less 10% discount, total billed 990.00.').answer, /should be 810\.00.*added instead of taken off/); assert.match(ledgerGap('Their statement says 12,400.00. Our ledger shows 11,150.00. Invoice 5521 for 1,250.00 is not in our ledger.').answer, /^IT RECONCILES ONCE INVOICE 5521/);
  assert.match(feeShort('Customer sent 980 EUR for our 1,000 EUR invoice, the bank took 15 EUR in charges. Settled?').answer, /EUR 5\.00 is not explained/); assert.match(walletCovers('A wallet holds 2.35 ETH. The invoice is 1.8 ETH and gas is 0.004 ETH.').answer, /0\.546 ETH LEFT/);
});
test('an 8-K date, an EIN prefix, a status page that is not held, and definitions last', () => {
  assert.match(eightKDue('The incident was judged material on 2 December 2026. By when must the 8-K be filed?').answer, /^BY TUESDAY 8 DECEMBER 2026/); assert.match(eightKDue('Judged material on 21 December 2026, 8-K due when?').answer, /MONDAY 28 DECEMBER 2026/); assert.match(einPrefix('Does the EIN 00-1234567 have a valid prefix?').answer, /^NO: 00/); assert.match(notHeldPage("reddit's status page: longest incident?", {}).answer, /^NOT KNOWN HERE: Reddit/);
  assert.match(lastWord('cve', 'What is EPSS?', { answer: 'NOT LOOKED UP: no number' }).answer, /^EPSS is the chance/); assert.equal(lastWord('cve', 'What is the CVSS score of CVE-2031-00001?', { answer: 'NOT LOOKED UP' }).answer, 'NOT LOOKED UP'); assert.equal(lastWord('cve', 'What does PR:H mean in CVSS?', { answer: 'PR:H is high' }).answer, 'PR:H is high');
});
test('orders against invoices, and published suppliers', async () => {
  assert.equal((await orderAgainst({ question: 'PO 4471 orders 200 units at $12.50 each, total $2,500. The invoice bills 200 units at $13.00, total $2,600. Match?' })).verified, false); assert.equal(await orderAgainst({ question: 'Is purchase order PO-55190 genuine?' }), null);
  assert.match(supplierOf({ question: 'Which cloud providers does Snowflake run on?' }).answer, /^AMAZON WEB SERVICES, GOOGLE CLOUD, MICROSOFT AZURE/); assert.match(supplierOf({ question: 'does slack sit on aws?' }).answer, /^YES: Slack/); assert.match(supplierOf({ question: 'Is Airbnb hosted on Azure?' }).answer, /^NOT SHOWN/); assert.match(supplierOf({ question: 'does notion run on aws' }).answer, /^NOT KNOWN HERE/); assert.equal(supplierOf({ question: 'Which federal agencies buy from Atlassian?' }), null);
});
test('payment risk: imitated addresses, safe accounts, cheques, and a call-back already made', async () => {
  const r = async (question) => (await answerRisk({ question })).risk_level; for (const q of ["An invoice came from a domain registered five days ago that differs by one letter from our supplier's domain.", 'Supplier acme-corp.com now writes from acrne-corp.com with an invoice.', "A caller from our bank's fraud team says to move the funds to a 'safe account' now.", 'A buyer sent a cheque for $12,000 for a $2,500 order and asks us to wire back the difference before it clears.']) assert.match(await r(q), /HIGH|CRITICAL/, q);
  assert.equal(await r('A long-standing supplier emailed a new bank account. We phoned the number we already had on file and their finance director confirmed the change.'), 'LOW'); assert.equal(await r('We buy from dell.com and microsoft.com.'), null);
});
test('delivery: a day with no month, biz days, calendar days', async () => {
  const d = (question) => answerDelivery({ question }, { now }); assert.equal((await d('ordered fri 18 dec 2026, 2 biz days promised, came mon 21st - on time??')).on_time, true); assert.equal((await d('Parcel due on the 12th of November 2026 and arrived on the 10th. On time?')).on_time, true); assert.equal((await d('The promised delivery date was 2026-11-20 and it showed up on 2026-11-27.')).days_late, 7); assert.match((await d('Shipped 28 February 2027 with 3-day delivery counted in calendar days. Due date?')).answer, /WEDNESDAY 3 MARCH 2027/);
  assert.ok(weigh({ cvss: 9.8, used: false }) > 0);
});
