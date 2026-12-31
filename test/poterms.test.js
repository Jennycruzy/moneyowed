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

test('order lines are multiplied out and the stated total checked, with the limit', async () => {
  const { orderSums, selfApproval, orderRule } = await import('../src/poterms.js');
  const a = orderSums('PO-7781 is for 40 laptops at USD 1,150 each and shows a total of USD 48,000. The approval limit is USD 50,000. Is the PO total right and is it within the limit?');
  assert.equal(a.amount, 46000); assert.match(a.answer, /^THE TOTAL IS WRONG: it should be USD 46,000\.00, not USD 48,000\.00, which is USD 2,000\.00 too high/); assert.match(a.answer, /right total of USD 46,000\.00 is within it/);
  const b = orderSums('PO 4500123: 12 monitors at EUR 210.00 = EUR 2,520.00, plus 3 docks at EUR 95.00 = EUR 285.00. The PO total is stated as EUR 2,850.00. Is the total correct?');
  assert.equal(b.amount, 2805); assert.match(b.answer, /EUR 45\.00 too high/); assert.match(b.answer, /two neighbouring digits the other way round/);
  const c = orderSums('Purchase order: 250 chairs at £84.50 each, total £21,125.00, signing limit £20,000. Can the team lead sign it?');
  assert.equal(c.status, 'total_right'); assert.equal(c.verified, false); assert.match(c.answer, /over it by GBP 1,125\.00, so it needs the next level of approval/);
  const d = orderSums('Order for 8 servers at $6,400 and 16 licences at $350; the PO total says $56,800.');
  assert.equal(d.status, 'total_right'); assert.equal(d.amount, 56800);
  assert.equal(orderSums('Who supplies the Australian Taxation Office?'), null);
  assert.equal(orderSums('PO-2291: is 40 laptops at USD 1,150 a fair price?'), null);
  const e = selfApproval('A purchase order for USD 18,000 was raised by A. Khan and approved by A. Khan. Policy requires a different approver above USD 10,000. Is this order validly approved?');
  assert.equal(e.verified, false); assert.match(e.answer, /^NO, IT IS NOT VALIDLY APPROVED: A\. Khan raised the order and approved it/); assert.match(e.answer, /above the USD 10,000\.00 threshold by USD 8,000\.00/);
  assert.match(selfApproval('PO for €6,500 created by Maria Lopez and authorised by Maria Lopez. Our rule needs a second approver over €5,000. OK?').answer, /^NO, IT IS NOT VALIDLY APPROVED: Maria Lopez/);
  assert.match(selfApproval('The buyer self-approved a purchase order of $2,300. Is that acceptable?').answer, /^NO, IT IS NOT VALIDLY APPROVED/);
  assert.match(selfApproval('An order for USD 4,000 was raised by J. Smith and approved by J. Smith. Policy requires a different approver above USD 10,000. Valid?').answer, /^WITHIN THE POLICY AS STATED, BUT STILL SELF-APPROVED/);
  assert.match(selfApproval('PO for USD 18,000 raised by A. Khan and approved by B. Osei. Policy requires a different approver above USD 10,000. Valid?').answer, /^THE APPROVAL IS BY A SECOND PERSON: A\. Khan raised the order and B\. Osei approved it/);
  assert.equal(selfApproval('Was the order approved by the finance director?'), null);
  assert.equal(orderRule('Payment terms are 2/10 Net 30 on an invoice of $5,000 dated 2026-12-01. What is due if it is paid on 2026-12-09?').status, 'terms_computed');
});

test('an order number is never read as a quantity', async () => {
  const { orderSums } = await import('../src/poterms.js');
  assert.equal(orderSums('Before I release payment, confirm purchase order 131905 for AGUILAR CONSULTANTS LLC at $35,904.00 in TRAN & DRAIN. Total amount $35,904.00.'), null);
  assert.equal(orderSums('PO 4471 for Northwind at USD 9,000, total USD 9,000. Verify.'), null);
  assert.equal(orderSums('We want to order 40 laptops at USD 1,150 each; the requisition total says USD 46,000.').status, 'total_right');
  assert.equal(orderSums('ERP record excerpt: PO number: 77 Vendor: X. 10 desks at $100 each, total $1,000.'), null);
});
