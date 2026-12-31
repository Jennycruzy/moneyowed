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
test('an order in one currency and its invoice in another do not match on the number alone', async () => {
  const a = await run('Purchase ledger: PO 3310 to Marzipine Optics, EUR 2,450.00. Their invoice MZ-77 reads GBP 2,450.00 for the same goods, all received. Treasury rate 1 GBP = 1.18 EUR. Can the invoice be matched to the PO?');
  assert.equal(a.status, 'mismatch'); assert.equal(a.discrepancy, 441); assert.match(a.answer, /worth EUR 2,891\.00/);
  assert.equal((await run('PO-11 was raised for USD 9,000. Supplier invoice S-204 came in at CAD 9,000 for the same work. Can I match them?')).status, 'currency_differs');
  assert.equal((await run('PO-11 was raised for USD 9,000. Invoice S-204 came in at USD 9,000. Match?')).reconciled, true);
});
test('two invoices against two deliveries: the one that bills more than its delivery is named', async () => {
  const a = await run('Reconcile invoices INV-730 and INV-731 with PO-5067 and receipts GR-19 and GR-20. PO: 90 helmets at $28.00. GR-19: 50. GR-20: 40. INV-730: 50 helmets, $1,400.00. INV-731: 50 helmets, $1,400.00. Which invoice does not tie out?');
  assert.equal(a.reconciled, false); assert.equal(a.discrepancy, 280); assert.match(a.answer, /^INV-731 DOES NOT TIE OUT/);
  assert.equal((await run('PO 55: 200 gaskets at EUR 2.10. Receipt R1: 120. Receipt R2: 80. Invoice A-1: 120 gaskets, EUR 252.00. Invoice A-2: 80 gaskets, EUR 168.00. Do both tie out?')).reconciled, true);
});
test('an invoice for an order already paid in full under another invoice is a duplicate', async () => {
  const a = await run('Three-way match INV-3022 (duplicate billing check: 100x PLC modules @ $150.00 = $15,000.00 USD referencing PO-8822) against ledger showing PO-8822 (100x @ $150.00 = $15,000.00 USD, already paid in full under INV-3005 on 2026-11-10) and GRN-512 (single delivery of 100 intact).');
  assert.equal(a.status, 'duplicate'); assert.equal(a.discrepancy, 15000);
});
test('records in a looser layout: several deliveries are added up before the invoice is judged', async () => {
  const a = await run('Documents for invoice BILL14595 (CAD) are listed. Delivery GR/24/5161 booked in 2025-06-06: Vise (SKU SF641) - quantity 9 Delivery GR/24/3214 booked in 2025-06-06: Vise (SKU SF641) - quantity 15 Bill BILL14595 raised 2026-07-04 (CAD): Vise (SKU SF641) - quantity 30, unit price 60.00 / subtotal 1800.00 / tax 10% = 180.00 / invoice total 1980.00 Order ORD/26/1553 placed 2026-07-26 (CAD): Vise (SKU SF641) - quantity 30, unit price 60.00 / tax rate 10%');
  assert.equal(a.reconciled, false); assert.equal(a.discrepancy, 396); assert.match(a.answer, /30 EA invoiced, 24 EA received/);
});
test('short shipment, freight the order rules out, a mislabelled tax rate, and a receipt given as a count', async () => {
  const a = await run('Three-way match INV-3015 (120x solar inverters @ $420.00 = $50,400.00 + $1,200.00 freight = $51,600.00 USD) against PO-8815 (120x @ $420.00 = $50,400.00, FOB terms, $0 freight) and GRN-505 (115 intact, 5 short-shipped).');
  assert.equal(a.reconciled, false); assert.equal(a.discrepancy, 3300); assert.match(a.answer, /Supported by the order and receipt: USD 48,300\.00/);
  const b = await run('Three-way match. PO-4504: 69 x CT-300 cable ties 300mm @ $12.00, tax rate 10%. Receipt: 69. Invoice INV-6504: subtotal $828.00, tax $165.60 labelled 10%, total $993.60. Reconciled?');
  assert.equal(b.reconciled, false); assert.match(b.answer, /tax at 10% of USD 828\.00 is USD 82\.80, not USD 165\.60/);
  const c = await run('Three-way match. PO-4103 Kencana Parts: 41 x HF-317 hydraulic filters @ $7.45, tax 10%. Receipt GR-5103: 41 received. Invoice INV-6103: 41 x $7.45, tax $30.55, total $336.00. Reconciled?');
  assert.equal(c.reconciled, true); assert.match(c.answer, /invoice, purchase order and goods receipt agree/); assert.match(c.answer, /41 × USD 7\.45 = USD 305\.45/);
  const d = await run('Order for 40 chairs at $55. We received 38. Invoice INV-9 bills 40 chairs at $55, total $2,200. OK to pay?');
  assert.equal(d.reconciled, false); assert.equal(d.discrepancy, 110);
});
test('an invoice and a ledger row given as two short records are compared field by field', async () => {
  const q = { invoice: 'Invoice 36C26226N0348: vendor PERMOBIL INC, amount 21527.45 USD, issued 28/1/2026', question: 'reconciled? Layout may differ; ref, vendor, amount, currency and month may not.' };
  assert.equal((await answerInvoice({ ...q, ledger: '36c26226n0348 | Permobil Inc | 21,527.45USD | 20260128' })).reconciled, true);
  const b = await answerInvoice({ ...q, ledger: '36c26226n0348 | Permobil Inc | 21,572.45USD | 20260128' }); assert.equal(b.reconciled, false); assert.match(b.answer, /amount: invoice USD 21,527\.45, ledger USD 21,572\.45/);
});
