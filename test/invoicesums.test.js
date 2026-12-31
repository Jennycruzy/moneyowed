import test from 'node:test';
import assert from 'node:assert/strict';
import { answerInvoice } from '../src/invoicematch.js';
import { sumCase } from '../src/invoicesums.js';

const ask = async (question) => (await answerInvoice({ question })).answer;

test('several deliveries are added up before the invoice is judged', async () => {
  assert.match(await ask('PO: 500 kg at GBP 3.10 per kg. Delivery 1: 200 kg received. Delivery 2: 280 kg received. Invoice: 500 kg at GBP 3.10 = GBP 1,550. Should we pay it in full?'), /^NO, DO NOT PAY IT IN FULL: pay GBP 1,488\.00 and hold GBP 62\.00\. The deliveries add up to 200 \+ 280 = 480 kg/);
  assert.match(await ask('We ordered 1,000 units at $4.50. 400 units arrived on 3 March, 350 units arrived on 10 March and 250 units arrived on 17 March. The supplier invoiced 1,000 units at $4.50. OK to pay?'), /^YES, PAY IT IN FULL: the deliveries add up to 400 \+ 350 \+ 250 = 1,000 units/);
  assert.match(await ask('Order for 60 pallets at EUR 120. 20 pallets were delivered in week 1 and 25 pallets were delivered in week 2. They billed 60 pallets at EUR 120. How much is supported?'), /pay EUR 5,400\.00 and hold EUR 1,800\.00/);
  assert.match(await ask('PO 300 boxes at USD 8. 150 boxes received Monday, 170 boxes received Friday. Invoice 300 boxes at USD 8.'), /^PAY THE INVOICE, AND EXPECT ANOTHER: .*20 boxes were received and are not on this invoice: accrue USD 160\.00/);
  // one delivery is left to the ordinary three-way match
  assert.equal(sumCase('PO: 100 units at $5. Receipt: 95 units received. Invoice: 100 units at $5 = $500.'), null);
});

test('several payments are added up against the invoice', async () => {
  assert.match(await ask('Invoice total is USD 5,000. Payments received: USD 2,000 on 1 December and USD 2,500 on 15 December. What is still outstanding?'), /^USD 500\.00 IS STILL OUTSTANDING: .*USD 2,000\.00 \+ USD 2,500\.00 = USD 4,500\.00/);
  assert.match(await ask('INV-204 was for €12,400.00. The customer paid €6,200.00 in May, €3,100.00 in June and €3,100.00 in July. Is anything still owed?'), /^NOTHING IS OUTSTANDING: .*paid in full/);
  assert.match(await ask('The bill came to £900. We sent two transfers, £500 and £450. What is the remaining balance?'), /^NOTHING IS OUTSTANDING: IT IS OVERPAID BY GBP 50\.00/);
  assert.equal(sumCase('Invoice total is USD 5,000 and the payment was USD 4,800. What is outstanding?'), null);
});

test('one invoice carried at two amounts: the difference, and a swap of digits is named', async () => {
  assert.match(await ask('The ledger shows INV-881 posted at 2,340.00 on 2026-11-02. The supplier statement lists INV-881 at 2,430.00. Reconcile them.'), /^THEY DO NOT AGREE: 90\.00 APART\. .*two neighbours swapped \(34 against 43\)/);
  assert.match(await ask('Our AP ledger has INV-5521 at $1,250.00; the vendor statement shows INV-5521 at $12,500.00. Which is it?'), /^THEY DO NOT AGREE: USD 11,250\.00 APART\. .*ten times the other/);
  assert.match(await ask('Ledger: INV-77 at EUR 640.00. Supplier statement: INV-77 for EUR 640.00. Do they reconcile?'), /^THEY AGREE: .*EUR 640\.00/);
  assert.equal(sumCase('The ledger shows INV-881 posted at 2,340.00. Is that right?'), null);
});
