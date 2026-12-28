import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOrder } from '../src/pocheck.js';
import { listRows } from '../src/orderrecords.js';
import { answerStated } from '../src/statedcheck.js';
import { unknownPast } from '../src/provider.js';
const none = { lookup: async () => null };
const po = (question, extra = {}, o = none) => checkOrder({ question, ...extra }, o);

test('a published list settles which supplier an order belongs to, in each layout', async () => {
  const dash = 'Council order list. 03/07/2019: s1020001 — NORTH BUILDERS LTD 24/09/2019: d3000002 — GREEN LAND LIMITED 15/07/2019: s1020003 — HILL CARE LTD I am checking ';
  assert.deepEqual(listRows(dash).map((r) => r.name), ['NORTH BUILDERS LTD', 'GREEN LAND LIMITED', 'HILL CARE LTD']);
  const yes = await po(dash + 'HILL CARE LTD on order s1020003. Reply as a JSON object.', { po_number: 's1020003', vendor: 'HILL CARE LTD' });
  assert.equal(yes.verified, true); assert.match(yes.answer, /^\{"po_number":"s1020003","checked_vendor":"HILL CARE LTD","verified":true\}/);
  const no = await po(dash + 'GREEN LAND LIMITED on order s1020003.', { po_number: 's1020003' });
  assert.equal(no.verified, false); assert.equal(no.status, 'supplier_mismatch'); assert.match(no.answer, /HILL CARE LTD for order s1020003, not GREEN LAND LIMITED/);
  // the pair in the words wins over fields filled from the first row
  const semi = 'PO s1020001; NORTH BUILDERS LTD; 28/08/2019 PO s1020002; ASTER MEDICAL LTD; 28/08/2019 Check the pairing ASTER MEDICAL LTD / s1020002.';
  const p = await po(semi, { po_number: 's1020001', vendor: 'NORTH BUILDERS LTD' }); assert.equal(p.verified, true); assert.equal(p.po_number, 's1020002');
  const bar = 'x1010001 | HAMPTON LTD | 24/02/2020 r1000002 | WEST LTD UK | 18/03/2020 Is WEST LTD UK the recorded supplier for r1000009?';
  assert.equal((await po(bar, { po_number: 'r1000009' })).status, 'not_found');
});
test('a short ERP record is added up and held to the claim, the limit and the budget left', async () => {
  const q = (claim, limit) => `Does PO-77 exist at USD ${claim}? Sample ERP record PO-77: lines 1,000, 2,500 and 500; approver limit ${limit}; budget line 9,000, already committed 4,000.`;
  assert.equal((await po(q('4,000', '4,000'))).verified, true);
  assert.equal((await po(q('4,100', '5,000'))).status, 'amount_mismatch');
  const over = await po(q('4,000', '3,900')); assert.equal(over.status, 'approval_missing'); assert.match(over.answer, /USD 100 over the approver's limit/);
});
test('a monthly invoice is held to its month, its amount and the months already paid', async () => {
  const q = (month, amount, paid = 'February and January already paid.') => `PO 88-17 is for 6 months of courier services at GBP 1,500/month (Jan–Jun). Invoice for ${month}: GBP ${amount}. ${paid}`;
  assert.equal((await po(q('March', '1,500'))).verified, true);
  assert.equal((await po(q('January', '1,500'))).status, 'already_paid');
  assert.equal((await po(q('August', '1,500'))).status, 'outside_order_period');
  assert.equal((await po(q('March', '1,700'))).status, 'amount_mismatch');
  assert.equal((await po(q('February', '1,500', 'February is not paid.'))).verified, true);
});
test('a missing second sign-off blocks release, a recorded higher one allows it', async () => {
  const s = await po('PO-C9 for GBP 900. Changes invalidate sign-off. Only finance re-signed, and both finance and the site lead are required. Can it be released?');
  assert.equal(s.verified, false); assert.match(s.answer, /sign-off by the site lead is missing/);
  const b = (x) => po(`PO 33-X. PO total AUD 120,000; approval limit is AUD 100,000 without board sign-off, which ${x} recorded.`);
  assert.equal((await b('is')).verified, true); assert.equal((await b('is not')).verified, false);
});
test('a total asked for is worked out, and only a stated approval verifies it', async () => {
  const q = (s) => po(`ERP record: PO-22, vendor Initech, 120 units at USD 35 each${s}. What is the PO total in USD?`);
  const a = await q(', approved'); assert.equal(a.verified, true); assert.equal(a.amount, 4200);
  const b = await q(''); assert.equal(b.verified, null); assert.equal(b.amount, 4200); assert.equal((await q(', not approved')).verified, null);
});
test('a federal award is held to its description, and a supplier cut to "INC" is read back from the question', async () => {
  const lookup = async (id) => ({ id, supplier: 'ACME DATA, INC', amount: 500, agency: 'Army', start: '2025-01-01', end: '2025-02-01', desc: 'JANITORIAL SUPPLIES', url: 'https://x' });
  const id = 'W911S225PB173', ask = (question, vendor) => po(question, { po_number: id, vendor }, { lookup });
  assert.equal((await ask(`Order ${id}: is it for laptops, $500?`)).status, 'purpose_mismatch');
  assert.equal((await ask(`Order ${id}: is it for janitorial supplies, $500?`)).verified, true);
  assert.equal((await ask(`Order: ${id}, ACME DATA, INC, USD 500.`, 'INC')).verified, true);
  assert.equal((await ask(`Order: ${id}, OTHER FIRM, INC, USD 500.`, 'INC')).status, 'supplier_mismatch');
});
test('one failing location among many is a local fault, not an outage', () => {
  const q = (question) => answerStated({ question, url: 'https://news.example.com' }, 'record');
  const a = q('A monitor in one city reports timeouts to https://news.example.com, while monitors in five other cities succeed with 200. What is the correct conclusion?');
  assert.equal(a.is_up, true); assert.match(a.answer, /local to the one/);
  assert.equal(q('One city reports timeouts, and five other cities also fail.'), null);
});
test('a past figure for an address that is not there is unknown, never "down"', () => {
  const now = new Date('2026-12-28T12:00:00Z'), view = { is_up: false, url: 'https://pay.site.example', error: 'the host name does not resolve', verdict: 'down', answer: 'No' };
  const a = unknownPast({ question: 'How many minutes of downtime did pay.site.example have on 10 October 2026?' }, view, { now });
  assert.equal(a.is_up, null); assert.match(a.answer, /^Cannot be determined: .* for 2026-10-10/);
  assert.equal(unknownPast({ question: 'Is pay.site.example up right now?' }, view, { now }), null);
});
