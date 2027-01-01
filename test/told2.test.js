import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketRate, splitOrder, linesTotal, leftToPay, sameInvoice, eightKFiled, ibanLand, shownTarget, tomorrowDns, dayLengths, ONE_DAY } from '../src/told2.js';
import { answerDelivery } from '../src/delivery.js';
import { secondTry } from '../src/told.js';
import { lastWord } from '../src/figures.js';
import { lookalike } from '../src/mailsec.js';

const now = new Date('2027-01-01T12:00:00Z'), d = (q) => answerDelivery(typeof q === 'string' ? { question: q } : q, { now });
test('tickets answered in time, against the share promised', () => {
  assert.match(ticketRate('they answered 912 tickets inside the 4hr window outta 950 total, the deal says 97 pct').answer, /^NOT MET.*96%.*10 more/); assert.equal(ticketRate('30 of 1,000 tickets were late; the target is 95%').fields.compliant, true); assert.equal(ticketRate('We had 5 of 9 servers up, 97%'), null);
});
test('a split order, lines against a total, what is left, and one invoice entered twice', () => {
  assert.match(splitOrder('Two orders to the same supplier on the same day, AUD 9,500 and AUD 9,800, with an approval limit of AUD 10,000 per order.').answer, /19,300\.00 together, AUD 9,300\.00 over/); assert.equal(splitOrder('Two orders to the same supplier, 2,000 and 3,000, limit 10,000.'), null); assert.equal(splitOrder('One order of 12,000 with a limit of 10,000 to the same supplier.'), null);
  assert.match(linesTotal('inv total says 18,450 but lines r 6,200 + 7,150 + 4,900 .. right?').answer, /^NO, THE TOTAL IS 200\.00 TOO HIGH/); assert.match(linesTotal('Lines 100.00, 250.00 and 50.00; total 400.00. Right?').answer, /^YES/); assert.equal(linesTotal('Lines 100.00 and 50.00 plus 20% VAT, total 180.00'), null);
  assert.match(leftToPay('Ledger shows a payable of GBP 12,400.00. Payments made: GBP 5,000.00 on 3 May and GBP 6,150.00 on 19 May. What is still outstanding?').answer, /^GBP 1,250\.00 IS STILL OUTSTANDING/); assert.equal(leftToPay('Invoice of 500.00, paid 200.00. What is still outstanding?'), null);
  assert.match(sameInvoice('Invoice A-1001 for USD 7,300.00 and invoice A1001 for USD 7,300.00. Pay both?').answer, /^NO, PAY ONE ONLY/); assert.equal(sameInvoice('Invoice A-1001 for USD 7,300.00 and invoice A-1002 for USD 7,300.00. Pay both?'), null);
});
test('an 8-K filed on a date, over a federal holiday', () => {
  const q = (x) => eightKFiled(`The incident was judged material on 14 January 2026 and the 8-K was filed on ${x}. On time?`); assert.match(q('21 January 2026').answer, /^ON TIME.*Monday 19 January 2026 was a holiday/); assert.match(q('22 January 2026').answer, /^LATE BY 1 DAY/);
});
test('an account in another country, a link that shows another address, and a future DNS record', () => {
  const ok = { answer: 'IBAN GB82WEST12345698765432 is correctly formed (GB)' }; assert.match(ibanLand('IBAN GB82 WEST 1234 5698 7654 32 and says they are based in Germany.', ok).answer, /^QUERY IT BEFORE PAYING/); assert.equal(ibanLand('IBAN GB82 WEST 1234 5698 7654 32, based in England.', ok), null);
  assert.match(shownTarget('A link shows the text www.mybank.com but the address is http://198.51.100.23/login.php.', {}).answer, /^YES, THIS IS A WARNING SIGN/); assert.equal(shownTarget('The text shows example.com but it goes to https://www.example.com/a', {}), null);
  assert.equal(lookalike('login.microsoftonline.com'), null); assert.ok(lookalike('microsoft-login.com'));
  assert.match(tomorrowDns('What will the A record of github.com be next week?', { answer: 'github.com: A', records: [{}] }).answer, /^NOT KNOWN/); assert.equal(tomorrowDns('What is the A record of github.com?', { answer: 'x', records: [{}] }), null);
});
test('the length of one incident, and short or small-letter names', () => {
  assert.ok(ONE_DAY.test('on 13 December 2026')); assert.match(dayLengths({ provider: 'GitHub', incidents: [{ title: 'Incident with Webhooks', started: '2026-12-13T19:13:26.110Z', ended: '2026-12-13T21:00:32.457Z' }] }).answer, /^IT LASTED 1 h 47 min/);
  assert.equal(secondTry('sanctions', { question: 'that russian bank sber - blocked in the US?' }, { status: 'name_missing' }).name, 'Sberbank of Russia'); assert.equal(secondTry('registry', { question: 'is rolls royce holdings still active at companies house' }, { status: 'company_missing' }).company, 'Rolls Royce Holdings');
  assert.equal(secondTry('links', { question: 'who does the dept of defence (australia) buy from' }, { status: 'no_links_on_record', organisation: 'dept of defence (australia)' }).organisation, 'Department of Defence');
});
test('a finding in code is not replaced by a definition', () => { assert.equal(lastWord('security-review', 'Our Flask service runs app.run(debug=True) in production. Any problem?', { answer: 'NOT SAFE AS IT IS: 2 findings' }).answer, 'NOT SAFE AS IT IS: 2 findings'); assert.match(lastWord('security-review', 'Why is it unsafe to commit an .env file?', { answer: 'NOT REVIEWED: nothing to read' }).answer, /^SECRETS IN A REPOSITORY/); });
test('deliveries: no date, no time of arrival, private orders and wine', async () => {
  assert.match((await d({ question: 'A shipment picked up on Friday goes by 2nd Day Air. When is it due?', carrier: 'UPS 2nd Day Air' })).answer, /^TUESDAY/); assert.match((await d('Order placed 3 February 2026 with delivery promised within 30 days. Delivered 6 March 2026. Late?')).answer, /^LATE.*1 day after/);
  assert.equal((await d('ordered xmas eve 2025, they said 10 working days, turned up 12 jan 2026')).window_end, '2026-01-07'); assert.match((await d('SLA: tendered 2026-12-16 10:00 UTC, promised by 2026-12-17 17:00 UTC, airport closure logged as force majeure. Breach?')).answer, /31 hours/);
  assert.match((await d('Is a signature required for order 8842?')).answer, /^NOT KNOWN FROM THE QUESTION/); assert.match((await d({ question: 'Can the doorman take it?', route: 'a winery, shipped within California' })).answer, /^ONLY IF THE PERSON AT THE DOOR IS 21/);
});
