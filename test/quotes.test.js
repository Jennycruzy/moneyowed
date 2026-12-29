import test from 'node:test';
import assert from 'node:assert/strict';
import { compareQuotes } from '../src/quotes.js';

test('prices per pack and per unit are compared on one unit', () => {
  const a = compareQuotes('Supplier A quotes R$ 1,020 per box of 12; supplier B quotes R$ 90 per unit. Which is cheaper per unit, and by how much?'); assert.equal(a.vendor, 'Supplier A'); assert.equal(a.amount, 85); assert.match(a.answer, /^SUPPLIER A IS CHEAPER by R\$5\.00 per unit, 5\.56% less than supplier B/);
  const b = compareQuotes('Acme offers $24 per dozen and Beta offers $1.90 each. Who is cheaper?'); assert.equal(b.vendor, 'Beta'); assert.match(b.answer, /5% less than Acme/); assert.match(compareQuotes('Vendor X: €50 for 100 units, Vendor Y: €0.50 per unit. Which is the best price?').answer, /^THE SAME PRICE/);
});
test('what cannot be compared is said, and other questions are left alone', () => {
  assert.match(compareQuotes('Supplier A quotes $100 per box; supplier B quotes $9 per unit. Which is cheaper?').answer, /does not say how many units a box holds/); assert.match(compareQuotes('Supplier A quotes $10 per unit; supplier B quotes €9 per unit. Which is cheaper?').answer, /different currencies/); assert.match(compareQuotes('Supplier A quotes $10 per kg; supplier B quotes $9 per unit. Which is cheaper?').answer, /different units/);
  assert.equal(compareQuotes('Who supplies Woolworths?'), null); assert.equal(compareQuotes('Is PO-1 for $500 approved?'), null);
});
