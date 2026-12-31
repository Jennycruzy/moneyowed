import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentTerms, dutiesSplit, otherCurrency, orderRule } from '../src/poterms.js';
import { checkOrder } from '../src/pocheck.js';

test('2/10 Net 30 is worked out to the day for each payment date', () => {
  const r = paymentTerms('Payment terms are `2/10 Net 30` on an invoice of `$5,000` dated `2026-12-01`. Compute exact amount due if paid on `2026-12-09` versus `2026-12-15`, and final due date.');
  assert.equal(r.status, 'terms_computed'); assert.equal(r.discount_until, '2026-12-11'); assert.equal(r.due_date, '2026-12-31');
  assert.deepEqual(r.checks, [{ paid_on: '2026-12-09', day: 8, discount: true, amount_due: 4900 }, { paid_on: '2026-12-15', day: 14, discount: false, amount_due: 5000 }]);
  assert.match(r.answer, /^USD 4,900\.00 if paid on 2026-12-09; USD 5,000\.00 if paid on 2026-12-15; final due date 2026-12-31\./);
});
test('other terms, a date in words, a weekend deadline, and terms with no date', () => {
  const a = paymentTerms('Invoice INV-22 for EUR 12,400 dated 14 November 2026 carries terms 1/15 net 45. What do we pay on 2026-11-28 and what is the last day to pay?');
  assert.equal(a.checks[0].amount_due, 12276); assert.equal(a.due_date, '2026-12-29'); assert.match(a.answer, /2026-11-29 \(date \+ 15 days\) \(a Sunday/);
  const b = paymentTerms('Terms 3/10 n/60, invoice £8,250.00 issued 2026-10-20. Paid 2026-11-05. Amount due?'); assert.equal(b.checks[0].amount_due, 8250); assert.equal(b.checks[0].discount, false);
  assert.equal(paymentTerms('Supplier terms are 2/10 Net 30. What does that mean?').status, 'terms_explained');
  assert.equal(paymentTerms('PO-411 is for 10 pallets at USD 250 each. Invoice shows 10/10 delivered, total USD 2,500. Match?'), null); assert.equal(paymentTerms('Net 30 terms, invoice USD 9,000.'), null);
});
test('an invoice in another currency than its order is not a match', () => {
  const r = otherCurrency('PO `#PO-9012` is denominated in `EUR 10,000`. Vendor invoices `USD 10,000` citing the same PO without currency amendment. Valid match?');
  assert.equal(r.verified, false); assert.match(r.answer, /^NOT A VALID MATCH: PO-9012 is for EUR 10,000\.00 and the invoice is for USD 10,000\.00/); assert.match(r.answer, /which the question says was not made/);
  assert.equal(otherCurrency('PO-300 for USD 9,000, invoice INV-7 for USD 9,000. Can it be released?'), null);
});
test('why duties are split, and a conflict that is described', () => {
  assert.match(dutiesSplit('Why does Segregation of Duties (SoD) in ERP forbid the exact same employee from (1) creating a new vendor master record, (2) approving a PO to that vendor, AND (3) posting Goods Receipt / releasing payment?').answer, /^BECAUSE ONE PERSON HOLDING ALL THREE STEPS/);
  assert.match(dutiesSplit('The same user created vendor V-88, approved PO-551 to it and posted the goods receipt. Is that a segregation of duties conflict?').answer, /^YES, THAT IS A SEGREGATION OF DUTIES CONFLICT/);
  assert.equal(dutiesSplit('PO-300 for USD 9,000, invoice INV-7 for USD 9,000.'), null); assert.equal(orderRule('Can PO-12 for USD 400 be released?'), null);
});
test('the order check answers these before it asks for missing details, and still checks stated figures', async () => {
  const a = await checkOrder({ question: 'Payment terms are 2/10 Net 30 on an invoice of $5,000 dated 2026-12-01. Amount due if paid on 2026-12-09?' }); assert.equal(a.status, 'terms_computed');
  const b = await checkOrder({ question: 'PO-300 for USD 9,000, invoice INV-7 for USD 9,000, goods receipt for the full quantity. Net 30 terms. Can it be released?' }); assert.equal(b.status, 'matches_stated_figures');
});
