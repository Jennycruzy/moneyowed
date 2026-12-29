import test from 'node:test';
import assert from 'node:assert/strict';
import { answerInvoice } from '../src/invoicematch.js';

const run = (question, more = {}) => answerInvoice({ question, ...more });
test('a second invoice for goods already billed is a duplicate, not a match', async () => {
  const a = await run('PO-9 (5u @ $10 = $50) and its GRN were already paid on INV-1A. INV-1B arrives with identical lines ($50).'); assert.equal(a.status, 'duplicate'); assert.equal(a.discrepancy, 50); assert.match(a.answer, /^DO NOT PAY INV-1B/);
  assert.notEqual((await run('Invoice INV-7: 5 units @ $10 = $50. PO-9: 5 units @ $10 = $50. Already paid? No.')).status, 'duplicate');
});
test('a debt paid in the wrong currency is valued at the stated rate, either way round', async () => {
  const a = await run('We were billed EUR 1,000.00 but paid USD 1,000.00 with spot at 1.25 USD/EUR. Close it?'); assert.equal(a.discrepancy, 200); assert.match(a.answer, /^NO, KEEP THE LINE OPEN: EUR 200\.00 is still owed/); assert.match((await run('We were billed EUR 1,000.00 and paid USD 1,250.00; 1 EUR = 1.25 USD. Close it?')).answer, /^YES, IT CAN BE CLOSED/); assert.match((await run('We were billed USD 1,000.00 and paid EUR 1,000.00 at 1.25 USD/EUR.')).answer, /overpaid/);
});
const REC = (inv, grn = '1. AB1 - Bolt (EA): 24') => `Does it square? PURCHASE ORDER P1 (SGD, 2026-01-02): 1. AB1 - Bolt (CASE of 12): 2 x 120.00 ; tax rate 10% GOODS RECEIPT R2 (2026-01-05): ${grn} INVOICE INV-3 (SGD, 2026-01-09): ${inv}`;
test('cases and pieces are brought to pieces before price and quantity are compared', async () => {
  const good = await run(REC('1. AB1 - Bolt (EA): 24 x 10.00 ; subtotal 240.00 ; tax 10% = 24.00 ; invoice total 264.00')); assert.equal(good.reconciled, true); assert.equal(good.discrepancy, 0);
  const price = await run(REC('1. AB1 - Bolt (EA): 24 x 120.00 ; subtotal 2880.00 ; tax 10% = 288.00 ; invoice total 3168.00')); assert.equal(price.discrepancy, 2904); assert.match(price.answer, /price of a whole CASE was charged for each piece/);
  const short = await run(REC('1. AB1 - Bolt (EA): 24 x 10.00 ; subtotal 240.00 ; tax 10% = 24.00 ; invoice total 264.00', '1. AB1 - Bolt (EA): 20')); assert.equal(short.discrepancy, 44); const sum = await run(REC('1. AB1 - Bolt (EA): 24 x 10.00 ; subtotal 240.00 ; tax 10% = 24.00 ; invoice total 274.00')); assert.equal(sum.discrepancy, 10); assert.equal(sum.reconciled, false);
});
test('a transfer between budget lines is added up, and an offset is checked', async () => {
  const q = (x) => `The worksheet listed paint $100, doors $300 and lights $200. The final ledger lists lights $250 and contingency -$${x}. How much changed?`, a = await run(q(650)); assert.match(a.answer, /^THE CHANGE IS \+USD 50\.00/); assert.match(a.answer, /THE TRANSFER BALANCES/); assert.match((await run(q(600))).answer, /DOES NOT BALANCE.*leaves USD 50\.00/);
});
test('what is missing stops an automatic posting, and numbers of documents alone settle nothing', async () => {
  const a = await run('The PDF shows `$90.00` without stating the currency, omits the VAT number and drops the PO reference. Can AP pay it automatically?'); assert.equal(a.status, 'on_hold'); assert.match(a.answer, /^NO: .*currency.*VAT number.*purchase order/s); assert.match((await run('Cumulative blanket check on BILL/24-1 under BPO/24-7: what is payable?')).answer, /^CANNOT BE SETTLED/);
});
test('"240x item @ price" and "240 intact" are read as quantities', async () => {
  const a = await run('Reconcile INV-3 (240x LED lamps @ EUR 85.00 = EUR 20,400.00 + EUR 500.00 pallets = EUR 20,900.00) against PO-8 (240x @ EUR 85.00 = EUR 20,400.00 + EUR 500.00 pallets = EUR 20,900.00) and GRN-5 (240 intact).'); assert.equal(a.reconciled, true, a.answer); assert.match(a.answer, /goods receipt agree/); assert.match(a.answer, /quantity against the receipt/);
});
test('a hostile question is read quickly', async () => { for (const x of ['already paid on INV-1 ', '1. AB - ', 'worksheet listed a $1, ', 'ledger lists ', 'PURCHASE ORDER P1 (', '1 USD/', 'without ', 'BILL/1-', 'a $1 ']) { const t = Date.now(); await run(`blanket transfer can we pay ${x.repeat(Math.ceil(7900 / x.length))}`); assert.ok(Date.now() - t < 1500, `${x} ${Date.now() - t}`); } });
