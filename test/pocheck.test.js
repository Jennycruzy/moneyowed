import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOrder, awardIn } from '../src/pocheck.js';

const AWARD = { id: 'W912AB24C0007', supplier: 'HARBOUR LIGHT SYSTEMS, LLC', amount: 412500.5, agency: 'Department of Defense', office: 'Department of the Army', start: '2024-02-01', end: '2025-01-31', desc: 'PIER LIGHTING', url: 'https://www.usaspending.gov/award/x' };
const lookup = async (id) => (id === AWARD.id ? AWARD : null);
const none = { lookup: async () => { throw new Error('should not be called'); } };

test('a US award number is recognised, a private order number is not', () => {
  assert.equal(awardIn('award W912AB-24-C-0007 please'), 'W912AB24C0007');
  assert.equal(awardIn('PO-2026-118'), null);
  assert.equal(awardIn('order 445-9921'), null);
});

test('an award is checked against the register: found, wrong amount, wrong supplier, absent, register down', async () => {
  const ok = await checkOrder({ question: 'Check award W912AB24C0007', vendor: 'Harbour Light Systems' }, { lookup });
  assert.equal(ok.verified, true); assert.equal(ok.amount, 412500.5); assert.match(ok.answer, /^VERIFIED: award W912AB24C0007/);
  const amt = await checkOrder({ question: 'Does PO W912AB24C0007 for USD 41,250.05 match the award?' }, { lookup });
  assert.equal(amt.verified, false); assert.equal(amt.status, 'amount_mismatch');
  assert.equal((await checkOrder({ question: 'Verify W912AB24C0007', vendor: 'Northgate Paint' }, { lookup })).status, 'supplier_mismatch');
  assert.equal((await checkOrder({ question: 'Verify W912AB24C0099' }, { lookup })).status, 'not_found');
  const down = await checkOrder({ question: 'Verify W912AB24C0007' }, { lookup: async () => { throw new Error('timeout'); } });
  assert.equal(down.verified, null); assert.equal(down.status, 'register_unavailable');
});

test('a blanket order cap counts what was already billed', async () => {
  const over = await checkOrder({ question: 'Blanket order BPO-77 has a not-to-exceed cap of $80,000 with $71,500 already billed. A new invoice arrives for $10,000. Valid?' }, none);
  assert.equal(over.verified, false); assert.equal(over.status, 'over_cap'); assert.match(over.answer, /USD 1,500 over/);
  const fits = await checkOrder({ question: 'Blanket order BPO-77 has a not-to-exceed cap of $80,000 with $71,500 already billed. A new invoice arrives for $8,000. Valid?' }, none);
  assert.equal(fits.verified, true);
});

test('unit price variance is held to the stated tolerance', async () => {
  const q = (p, t) => `PO 55-10. PO unit price $20.00 × 100 = $2,000. Invoice: 100 × $${p} = $${t}. Receipt: 100 units. Tolerance policy: 5% price variance.`;
  assert.equal((await checkOrder({ question: q('20.80', '2,080') }, none)).verified, true);
  const b = await checkOrder({ question: q('21.60', '2,160') }, none);
  assert.equal(b.status, 'price_variance'); assert.match(b.answer, /8% above/);
});

test('short receipt, early invoice and an impossible lead time are caught', async () => {
  assert.equal((await checkOrder({ question: 'PO 9001: ordered 40 units, received 31 units, invoiced 40 units. Pay it?' }, none)).status, 'quantity_mismatch');
  assert.equal((await checkOrder({ question: 'PO 9002 date 14 May, USD 300. Invoice dated 9 May for USD 300.' }, none)).status, 'invoice_before_order');
  const l = await checkOrder({ question: 'PO #9003 issued 2026-03-02 requesting delivery 2026-03-09 with a contracted lead time of 14 calendar days.' }, none);
  assert.equal(l.status, 'lead_time_conflict'); assert.match(l.answer, /2026-03-16/);
});

test('budget and approval limits', async () => {
  const a = await checkOrder({ question: 'Purchase order PO-31 is $90,000. The approval ceiling is $50,000. The workflow records only CFO approval.' }, none);
  assert.equal(a.status, 'approval_missing');
});

test('an order with no stated details is not decided and nothing is guessed', async () => {
  const a = await checkOrder({ po_number: 'PO-R9', vendor: 'Lamp Works', question: 'Can it be released?' }, none);
  assert.equal(a.verified, null); assert.equal(a.amount, null); assert.equal(a.status, 'details_missing');
});
