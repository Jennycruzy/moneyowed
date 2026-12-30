import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitOrders, checkOrder, awardIn } from '../src/pocheck.js';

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

test('an invoice against an order recorded as closed and fully billed is never passed', async () => {
  const a = await checkOrder({ po_number: 'PO-3099', question: 'PO `#PO-3099` is `CLOSED / FULLY BILLED` ($12,000 paid last month). A new invoice arrives referencing `#PO-3099` for another $12,000. Verification verdict?' }, none);
  assert.equal(a.verified, false); assert.equal(a.status, 'order_closed'); assert.equal(a.amount, 12000);
  assert.match(a.answer, /^NOT VERIFIED: .*closed and fully billed, with USD 12,000 already paid/);
  const b = await checkOrder({ po_number: 'PO-1', question: 'PO PO-1 is closed. A new invoice arrives for $400. Pay it?' }, none);
  assert.equal(b.verified, false); assert.equal(b.status, 'order_closed');
});

test('an approval question is answered from the recorded status, and only from a stated one', async () => {
  const no = await checkOrder({ po_number: 'PO-2232', vendor: 'Globex', question: 'Purchase order verification on 2026-12-20: ERP record: PO-2232, vendor Globex, amount EUR 15,500, status: pending approval, budget EUR 20,000. Is PO-2232 approved? Answer yes or no.' }, none);
  assert.equal(no.verified, false); assert.equal(no.status, 'not_approved'); assert.equal(no.amount, 15500);
  assert.match(no.answer, /^NOT VERIFIED: no, .*status as pending approval, not approved/);
  const yes = await checkOrder({ po_number: 'PO-1', question: 'ERP record: PO-1, vendor Acme, amount $900, status: approved. Is PO-1 approved? Answer yes or no.' }, none);
  assert.equal(yes.verified, true); assert.match(yes.answer, /^VERIFIED on the stated figures: yes, /);
  for (const s of ['rejected', 'draft']) assert.equal((await checkOrder({ po_number: 'PO-1', question: `ERP record: PO-1, vendor Acme, amount $900, status: ${s}. Is PO-1 approved?` }, none)).status, 'not_approved');
  // figures that agree do not settle an approval question
  const open = await checkOrder({ po_number: 'PO-1', question: 'ERP record: PO-1, vendor Acme, amount $900, status: open, budget $2,000. Is PO-1 approved?' }, none);
  assert.equal(open.verified, null); assert.equal(open.status, 'approval_not_stated');
  // a request to confirm, a question and a party's own claim are not a record
  for (const q of ['Caller asks to confirm PO is approved.', 'Is PO-1 approved?', 'The vendor says PO-1 is approved. Release it?', 'Please confirm that PO-1 is approved and closed.', 'Is the status approved?', 'PO-1 is not closed. What is its total?']) {
    const a = await checkOrder({ po_number: 'PO-1', question: q }, none);
    assert.equal(a.verified, null, q); assert.equal(a.status, 'details_missing', q);
  }
});

test('a cancelled, held or over-budget order is not released', async () => {
  assert.equal((await checkOrder({ po_number: 'PO-1', question: 'PO-1 was cancelled on 2 May. Vendor invoice for $900 received. Valid?' }, none)).status, 'order_cancelled');
  assert.equal((await checkOrder({ po_number: 'PO-1', question: 'ERP record: PO-1, vendor Acme, amount $900, status: on hold. Can it be released?' }, none)).status, 'order_on_hold');
  const b = await checkOrder({ po_number: 'PO-1', question: 'ERP record: PO-1, vendor Acme, amount $25,000, status: approved, budget $20,000. Can it be released?' }, none);
  assert.equal(b.verified, false); assert.equal(b.status, 'over_budget'); assert.match(b.answer, /USD 5,000 more than the USD 20,000 budget/);
});

test('what was already paid is added to a new invoice and held to the order value', async () => {
  const over = await checkOrder({ po_number: 'PO-1', question: 'PO-1 total is $10,000. $8,000 paid to date. A new invoice for $3,000 arrives.' }, none);
  assert.equal(over.verified, false); assert.equal(over.status, 'over_billed'); assert.match(over.answer, /USD 1,000 over the order of USD 10,000/);
  assert.equal((await checkOrder({ po_number: 'PO-1', question: 'PO-1 total is $10,000. $6,000 paid to date. A new invoice for $3,000 arrives.' }, none)).verified, true);
});

test('figures that agree are not passed when the question also states something that undoes them', async () => {
  const d = await checkOrder({ po_number: 'PO-1', question: 'PO-1 for $500. Invoice for $500, flagged as a possible duplicate of INV-3.' }, none);
  assert.equal(d.verified, null); assert.equal(d.status, 'needs_review'); assert.match(d.answer, /^NOT VERIFIED: .*"duplicate"/);
  const p = await checkOrder({ po_number: 'PO-1', question: 'PO-1 for $500. Invoice INV-9 for $500 was already paid on 2 May.' }, none);
  assert.equal(p.verified, null); assert.equal(p.status, 'needs_review');
  assert.equal((await checkOrder({ po_number: 'PO-1', question: 'PO-1 for $500. Invoice for $500. This is not a duplicate.' }, none)).verified, true);
});

test('a record quoted in the question is compared field by field with what is asked', async () => {
  const rec = (o = {}) => `ERP record excerpt (register snapshot 2026-12-16): PO number: ${o.po || '26007756'} Vendor: ${o.vendor || 'HENRY SCHEIN INC'} Total amount: ${o.amount || '$1,852.00'} Department: ${o.dept || 'EMS'} Cost center: OPERATIONS Status: ${o.status || 'Closed'} Entered: 2026-12-01`;
  const ask = 'Quick check: Does the ERP hold purchase order 26007756 for HENRY SCHEIN INC, amount $1,852.00, under department EMS? ';
  const p = { po_number: '26007756', vendor: 'HENRY SCHEIN INC' };
  const ok = await checkOrder({ ...p, question: ask + rec() }, none);
  assert.equal(ok.verified, true); assert.equal(ok.status, 'matches_record'); assert.equal(ok.amount, 1852);
  assert.match(ok.answer, /^VERIFIED on the record quoted in the question: .*supplier HENRY SCHEIN INC as asked; amount USD 1,852 as asked; department EMS as asked\. Recorded status: closed\.$/);
  for (const [o, re] of [[{ vendor: 'BOLT SUPPLY CO' }, /supplier on the record is BOLT SUPPLY CO, not HENRY SCHEIN INC/], [{ amount: '$18,520.00' }, /amount on the record is USD 18,520, not USD 1,852/], [{ po: '26007765' }, /record quoted is for order 26007765, not 26007756/], [{ dept: 'FIRE' }, /department on the record is FIRE, not EMS/]]) {
    const a = await checkOrder({ ...p, question: ask + rec(o) }, none);
    assert.equal(a.verified, false, JSON.stringify(o)); assert.equal(a.status, 'record_mismatch'); assert.match(a.answer, re);
  }
  // the same record, asked about release, approval or a new invoice
  assert.equal((await checkOrder({ ...p, question: 'Can purchase order 26007756 be released? ' + rec({ status: 'Cancelled' }) }, none)).status, 'order_cancelled');
  assert.equal((await checkOrder({ ...p, question: 'Is purchase order 26007756 approved? ' + rec() }, none)).status, 'approval_not_stated');
  assert.equal((await checkOrder({ ...p, question: 'A new invoice for $1,852.00 arrives for purchase order 26007756. ' + rec() }, none)).status, 'order_closed');
});

test('earlier verdicts on stated figures are unchanged', async () => {
  const cases = [
    ['invoice_before_order', { po_number: 'PO 1180-445', vendor: 'Monarch Paper Co.', question: 'PO 1180-445, vendor Monarch Paper Co. PO date 3 Dec, delivery due 10 Dec, USD 980. Invoice dated 28 Nov for USD 980.' }],
    ['over_budget', { po_number: 'PO-AWS-2026-904', vendor: 'Amazon Web Services EMEA SARL', question: 'Audit ERP Purchase Order PO-AWS-2026-904 in Oracle Cloud ERP for Enterprise AWS Cloud Consumption: Vendor = Amazon Web Services EMEA SARL (Vendor #V-3011); PO Notional = $3,500,000.00 (Annual prepayment commitment under 3-Year Enterprise Discount Program); Cost Center = CC-IT-INFRA-01 (Approved Annual Budget = $4,000,000.00; Year-to-Date Committed = $1,800,000.00; Uncommitted = $2,200,000.00). Corporate DOA specifies: CIO approval ceiling is $2,000,000.00; commitments > $2,000,000.00 require joint digital sign-off from Chief Information Officer (CIO) and Chief Financial Officer (CFO). PO approval workflow currently records only CIO approval.' }],
    ['over_cap', { po_number: 'BPO-2026-04', question: 'Blanket Purchase Order `#BPO-2026-04` has a `not-to-exceed` cap of `$50,000`, with `$44,000` already released/billed. A new release invoice arrives for `$9,000`. Valid within cap?' }],
    ['lead_time_conflict', { po_number: '88107', question: 'Audit PO #88107 delivery date: PO issued 2026-12-16 requesting delivery 2026-12-18 (2 days) on a custom CNC part with contracted supplier lead time of 21 calendar days.' }],
    ['price_variance', { po_number: '3100-772', vendor: 'Stark Industrial Supply', question: 'PO 3100-772 (vendor: Stark Industrial Supply). PO unit price $48.00 × 150 = $7,200. Invoice: 150 × $52.00 = $7,800. Receipt: 150 units. Tolerance policy: 2% price variance.' }],
    ['details_missing', { po_number: 'PO-2233', vendor: 'Initech', question: 'What is the PO total in USD?' }],
    ['details_missing', { po_number: 'ZZH745897', vendor: 'Nisai Virtual Academy Ltd', question: 'Is the association of purchase order ZZH745897 with Nisai Virtual Academy Ltd consistent with the attached dated procurement extract?' }],
  ];
  for (const [status, p] of cases) assert.equal((await checkOrder(p, none)).status, status, p.po_number);
  const aws = await checkOrder(cases[1][1], none);
  assert.match(aws.answer, /USD 1,300,000 more than the USD 2,200,000 still uncommitted; .*only CIO approval is recorded/);
});

test('a status word is read for what it says: waiting for delivery is not waiting for approval', async () => {
  const d = await checkOrder({ po_number: 'PO-5', question: 'PO-5 is pending delivery. PO amount $500. Invoice for $500. Pay?' }, none);
  assert.equal(d.verified, true); assert.equal(d.status, 'matches_stated_figures');
  assert.equal((await checkOrder({ po_number: 'PO-5', question: 'ERP record: PO-5, amount $500, status: pending. Is PO-5 approved?' }, none)).status, 'not_approved');
  assert.equal((await checkOrder({ po_number: 'PO-5', question: 'PO-5 is awaiting sign-off. Can it be released?' }, none)).status, 'not_approved');
});

test('an invoice set beside a quoted record is held to the order amount on it, not taken for the amount asked', async () => {
  const rec = 'ERP record excerpt: PO number: 5001 Vendor: ACME TOOLS INC Total amount: $300.00 Department: FLEET Status: Open Entered: 2026-11-02';
  const p = { po_number: '5001', vendor: 'Acme Tools Inc' };
  const over = await checkOrder({ ...p, question: 'An invoice for $450.00 arrives for purchase order 5001. ' + rec }, none);
  assert.equal(over.verified, false); assert.equal(over.status, 'amount_mismatch'); assert.match(over.answer, /invoice of USD 450 is USD 150 \(50%\) above the order of USD 300/);
  assert.equal((await checkOrder({ ...p, question: 'An invoice for $300.00 arrives for purchase order 5001. ' + rec }, none)).verified, true);
  // the amount can also arrive as a field of the request
  assert.equal((await checkOrder({ ...p, amount: '350', question: 'Verify this order against the record. ' + rec }, none)).status, 'record_mismatch');
  assert.equal((await checkOrder({ po_number: 'PO-5001', vendor: 'Acme Tools Inc.', amount: '300', question: 'Verify this order against the record. ' + rec }, none)).status, 'matches_record');
});

test('orders split to stay under a limit are judged together', () => {
  const a = splitOrders('Manager approval limit is $5,000. Three POs ($4,900, $4,900, $4,900) are issued on the same day to the same vendor for sequential parts of one engagement.'); assert.equal(a.verified, false); assert.equal(a.amount, 14700); assert.match(a.answer, /USD 9,700 over it/);
  assert.equal(splitOrders('Approval limit is $5,000. Two POs ($1,000, $900) to the same vendor on the same day.'), null); assert.equal(splitOrders('Approval limit is $5,000. Two POs ($4,900, $4,800) to different vendors.'), null);
});
test('split orders are read in other wordings and currencies, and two currencies are never added', () => {
  const a = splitOrders('Three purchase orders of USD 4,900 each were raised on the same day to the same supplier. The approval limit is USD 5,000.'); assert.equal(a.amount, 14700); const b = splitOrders('Orders above A$10,000 need director approval. Two orders, A$9,500 and A$9,800, went to the same supplier the same day.'); assert.equal(b.currency, 'AUD'); assert.equal(b.amount, 19300);
  assert.equal(splitOrders('The limit is EUR 5,000. Two purchase orders of USD 4,900 each to the same supplier.'), null); assert.equal(splitOrders('Purchase orders of $4,900 and $4,800 went to two different vendors. Limit $5,000.'), null);
});
