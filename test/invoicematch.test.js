import test from 'node:test';
import assert from 'node:assert/strict';
import { answerInvoice, num } from '../src/invoicematch.js';

const run = (question, more = {}) => answerInvoice({ question, ...more }), is = async (q, ok, gap, re) => { const a = await run(q); assert.equal(a.reconciled, ok, a.answer); assert.equal(a.discrepancy, gap, a.answer); if (re) assert.match(a.answer, re); return a; };
test('amounts are read as people write them, and an invoice number is not an amount', async () => {
  assert.deepEqual(['1,234.56', '1.234,56', '1 000', '12,5', '1,250', '0.18', '1.234.567'].map(num), [1234.56, 1234.56, 1000, 12.5, 1250, 0.18, 1234567]);
  await is('Invoice INV-22 $4,560.00, ledger entry $4,650.00. Is it reconciled?', false, 90, /same digits in another order/); await is('Does invoice INV-2024-001 for $5,000 match the ledger entry of $5,000?', true, 0); await is('Invoice total €1.234,56 vs ledger €1.234,56', true, 0);
});
test('a three-way match finds the price and the quantity, and what the documents support', async () => {
  await is('Invoice INV-100: 100 units at $12.50, total $1,250. PO-55: 100 units at $12.00. Goods receipt: 95 units received.', false, 110, /5 billed without goods.*USD 0\.50 too much a unit.*Supported by the order and receipt: USD 1,140\.00/);
  await is('We ordered 200 units, received 180, and were billed for 200 at $15 each. What is the discrepancy?', false, 300); await is('Received 100 units, 8 damaged. Invoice 100 units at £4. PO 100 units at £4.', false, 32, /92 accepted/);
  await is('PO: 50 laptops at $900 each. Invoice: 50 laptops at $900 each plus 10% tax, total $49,500. GRN: 50 laptops. Match?', true, 0); await is('Purchase order PO-1001: 10 monitors @ $200. Goods received note: 10 monitors. Supplier invoice: 12 monitors @ $200, VAT 20%, total $2,880.', false, 400, /USD 480\.00 with tax/);
  await is('The invoice bills 1,000 kg of steel at €1.20/kg; the PO price is €1.15/kg; the delivery note says 985 kg.', false, 67.25);
});
test('several items are matched by name, in words, a table and JSON', async () => {
  const a = await is('Invoice lists Widget A 10 x $5.00, Widget B 20 x $3.00, total $110. PO lists Widget A 10 x $5.00, Widget B 15 x $3.00. Receipt shows Widget A: 10, Widget B: 15.', false, 15); assert.equal(a.mismatches.length, 2); assert.ok(a.mismatches.every((x) => x.startsWith('Widget B')));
  await is('| Doc | Item | Qty | Unit price |\n|---|---|---|---|\n| Invoice | Paper | 10 | $5.00 |\n| PO | Paper | 10 | $4.50 |\n| Receipt | Paper | 9 | |', false, 9.5); await is('| Item | PO qty | Received qty | Invoice qty | Unit price |\n|---|---|---|---|---|\n| Pens | 100 | 90 | 100 | $2 |\n| Ink | 5 | 5 | 5 | $30 |', false, 20, /Pens/);
  await is('{"invoice":{"lines":[{"sku":"A1","qty":10,"unit_price":5},{"sku":"B2","qty":4,"unit_price":25}],"tax":15,"total":165},"po":{"lines":[{"sku":"A1","qty":10,"unit_price":5},{"sku":"B2","qty":4,"unit_price":20}]},"receipt":{"lines":[{"sku":"A1","qty":10},{"sku":"B2","qty":3}]}}', false, 40);
});
test('lists of entries are matched by number, with what is missing and what is there twice', async () => {
  const a = await is('Reconcile: Invoices INV-101 $500, INV-102 $750, INV-103 $1,200. Ledger: INV-101 $500, INV-102 $570, INV-104 $300.', false, 1680, /net difference USD 1,080\.00/); assert.equal(a.mismatches.length, 3);
  await is('INV-300 $100, INV-301 $200, INV-300 $100 on the vendor invoices; the AP ledger has INV-300 $100, INV-301 $200. Duplicates?', false, 100, /possible duplicate/); await is('Bank payment of $3,500 against invoices INV-1 $1,500 and INV-2 $2,000', true, 0); await is('PO-2231 approved $42,000. Invoices so far: INV-1 $20,000 and INV-2 $25,000.', false, 3000);
});
test('the invoice\'s own arithmetic, tax, tolerance, discount, fee and double posting', async () => {
  await is('Invoice subtotal $1,000, VAT 20% $200, total $1,250. Is it right?', false, 50); await is('Invoice 3 line items: hosting 1 x $99, support 5 hours x $80, setup 1 x $250; tax 8.25%; total $810.79. Correct?', true, 0, /^ADDS UP/); await is('Invoice INV-5 is $1,080 including $80 tax; the ledger has $1,000. Why?', false, 80, /exactly the tax/);
  await is('Invoice: $5,250. PO: $5,000. Tolerance 5%. Pass?', true, 0); await is('Invoice: $5,300. PO: $5,000. Tolerance 5%. Pass?', false, 300); await is('Invoice INV-9 total $10,000; ledger shows $9,800; payment terms 2/10 net 30.', true, 0, /early-payment discount/);
  await is('Invoice INV-77 for $2,400 was paid $2,375 because of a $25 wire fee.', false, 25, /exactly the fee/); await is('AP says invoice INV-55 = $700. GL shows $700 posted twice.', false, 700, /Reverse the second posting/);
});
test('nothing is guessed: no figures, one side only, or two currencies without a rate', async () => {
  assert.equal((await run('Three-way match invoice INV-8841 against PO-2231 and the goods receipt.')).status, 'figures_missing'); assert.equal((await run('Invoice INV-1 is $500. Does it match the ledger?')).reconciled, null); assert.equal((await run('Invoice EUR 1,000 vs PO USD 1,080')).status, 'currency_differs');
  await is('Invoice EUR 1,000 vs ledger USD 1,080 at rate 1.08', true, 0); assert.equal((await run('What is a three-way match?')).status, 'explained'); assert.equal((await run('', { invoice: 'INV-1 total $500', ledger: '$450' })).discrepancy, 50);
});
test('a hostile question is read quickly', async () => { for (const x of ['Invoice ', 'Invoice 1 x $1 ', '1 ', '1,000', '$1 ', 'a b ', 'INV-1 $1 ', '10 units ', 'Aa Bb ', 'A 10 x ', '{"invoice":', '1.1.1', '| 1 ', '1|2|3\n']) { const s = Date.now(); await run(x.repeat(Math.ceil(8000 / x.length))); assert.ok(Date.now() - s < 700, `${x} took ${Date.now() - s} ms`); } });
