import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOrder } from '../src/pocheck.js';
import { answerTerms, termsView } from '../src/slaterms.js';
import { answerStated } from '../src/statedcheck.js';
import { againstAsked } from '../src/miner.js';
import { answerUpptime, readUpptime } from '../src/upptime.js';
import { bodyError, plainError } from '../src/probe.js';
import { unknownPast } from '../src/provider.js';
const po = (question, extra = {}) => checkOrder({ question, ...extra }, { lookup: async () => null });
const sla = (question) => termsView(answerTerms({ question }, { now: new Date('2026-12-29T12:00:00Z') }));
const api = (question, extra = {}) => answerStated({ question, ...extra }, 'history');

const yaml = ({ cap = '9000.00', ext = '200.00', status = 'Approved', limit = '5000.00', vendor = 'Harbour Valves Ltd', asked = '1,220.00' } = {}) => `Check order HV-PO-11 (Harbour Valves Ltd, $${asked}, CC-100-PLANT) for line math, sign-off limit and remaining budget. erp_extract: po_header: po_id: HV-PO-11 vendor: "${vendor} (V-1)" cost_center: CC-100-PLANT stated_subtotal: 1200.00 freight_usd: 20.00 stated_po_total: 1220.00 line_items: - line: 1, sku: A-1, desc: "Valve", qty: 4, unit_price: 250.00, stated_ext: 1000.00 - line: 2, sku: A-2, desc: "Seal 30A", qty: 10, unit_price: 20.00, stated_ext: ${ext} approval_control: status: "${status}" role: "Director" tier_limit_usd: ${limit} budget_ledger: budget_cap_usd: ${cap} prior_encumbrances_usd: 1000.00`;
test('a YAML order extract is added up and held to its limit and free budget', async () => {
  const ok = await po(yaml(), { po_number: 'HV-PO-11' }); assert.equal(ok.verified, true, ok.answer); assert.equal(ok.amount, 1220); assert.match(ok.answer, /Budget left after the order: USD 6,780/);
  const over = await po(yaml({ cap: '2000.00' }), { po_number: 'HV-PO-11' }); assert.equal(over.verified, false); assert.equal(over.status, 'over_budget'); assert.match(over.answer, /USD 220 more than the USD 1,000 still free/);
  assert.equal((await po(yaml({ ext: '210.00' }), { po_number: 'HV-PO-11' })).status, 'arithmetic_error');
  assert.equal((await po(yaml({ status: 'Pending' }), { po_number: 'HV-PO-11' })).status, 'not_approved');
  assert.equal((await po(yaml({ limit: '1000.00' }), { po_number: 'HV-PO-11' })).status, 'approval_missing');
  assert.equal((await po(yaml({ vendor: 'Other Metals Inc' }), { po_number: 'HV-PO-11' })).status, 'record_mismatch');
  assert.equal((await po(yaml({ asked: '1,320.00' }), { po_number: 'HV-PO-11' })).status, 'amount_mismatch');
  assert.equal((await po(yaml(), { po_number: 'HV-PO-12' })).status, 'record_mismatch');
});
test('the same order in "::" rows and in JSON gives the same answer', async () => {
  const rows = (alloc) => `Is GX-26-1 booked to Nord Pack GmbH at CHF 1,250.00 under CC-7-GRID approved and covered by budget? AUDIT_EXTRACT :: erp.example :: CHF HEADER :: GX-26-1 :: Nord Pack GmbH (SUP-1) :: CC-7-GRID ITEM_1 :: AB-1 :: Carton :: qty 5 :: rate CHF 200.00 :: ext CHF 1,000.00 CHARGES :: sub CHF 1,000.00 :: ship CHF 150.00 :: hndl CHF 100.00 :: stated_tot CHF 1,250.00 GOVERNANCE :: Approved :: VP Supply [SIG-1] :: limit CHF 9,000.00 ENCUMBRANCE :: alloc CHF ${alloc} :: prior_committed CHF 500.00`;
  const a = await po(rows('5,000.00'), { po_number: 'GX-26-1' }); assert.equal(a.verified, true, a.answer); assert.match(a.answer, /CHF 3,250/);
  assert.equal((await po(rows('1,000.00'), { po_number: 'GX-26-1' })).status, 'over_budget');
  const json = (st) => `Verify PO J-77 for Lake Tools Inc at $90.00. {"po_number":"J-77","vendor":"Lake Tools Inc","lines":[{"sku":"X","qty":3,"unit_price":30.00,"ext":90.00}],"total":90.00,"approval":{"status":"${st}","limit":100.00}}`;
  assert.equal((await po(json('approved'), { po_number: 'J-77' })).verified, true); assert.equal((await po(json('rejected'), { po_number: 'J-77' })).status, 'not_approved');
});
test('an extract with no approval in it is never called verified', async () => {
  const a = await po('Verify PO J-78 for Lake Tools Inc at $90.00. {"po_number":"J-78","vendor":"Lake Tools Inc","lines":[{"sku":"X","qty":3,"unit_price":30.00,"ext":90.00}],"total":90.00}', { po_number: 'J-78' });
  assert.equal(a.verified, null); assert.equal(a.status, 'approval_not_stated');
});
test('one person raising and approving an order blocks it', async () => {
  const q = (signer) => `Verify PO-55: Vendor = V-1 (Dale Ltd), PO Value = GBP 900, Available Budget = GBP 5,000. Log: requisition created by user ID 'a.shaw', vendor bank account updated on 2026-11-01 by 'a.shaw', and PO-55 approved by '${signer}'.`;
  const a = await po(q('a.shaw'), { po_number: 'PO-55' }); assert.equal(a.verified, false); assert.equal(a.status, 'segregation_of_duties'); assert.match(a.answer, /bank details/);
  assert.notEqual((await po(q('m.reid'), { po_number: 'PO-55' })).status, 'segregation_of_duties');
});
test('a state written as a field counts, one that is only asked about does not', async () => {
  assert.equal((await po('PO check: PO-91: vendor Acme Corp, $42,000, status APPROVED, budget remaining $60,000. Claim: approved and within budget.')).verified, true);
  assert.notEqual((await po('Confirm whether PO-91 for $42,000 has status approved with $60,000 budget remaining.')).verified, true);
  assert.equal((await po('PO check: PO-91: vendor Acme Corp, $42,000, status PENDING, budget remaining $60,000. Is it approved?')).verified, false);
});
test('an order the system does not hold is not found, and a duplicate search with no hits is not that', async () => {
  const a = await po('PO check: PO-96: ERP search for PO-96 returns zero records; vendor presents emailed PDF.', { po_number: 'PO-96' }); assert.equal(a.verified, false); assert.equal(a.status, 'not_found');
  assert.notEqual((await po('PO-96 for $400, budget $900. ERP search for duplicate invoices returns zero records.', { po_number: 'PO-96' })).status, 'not_found');
});
test('"give the department and status" is a request, not a department name', async () => {
  const a = await po('Before I release payment, confirm purchase order 5511 for ELM LLC at $350.00 in TRAN & DRAIN. Give the department and status too. ERP record excerpt: PO number: 5511 Vendor: ELM LLC Total amount: $350.00 Department: TRAN & DRAIN Status: Closed Entered: 2013-11-20', { po_number: '5511', vendor: 'ELM LLC' });
  assert.equal(a.verified, true, a.answer); assert.match(a.answer, /department TRAN & DRAIN as asked/); assert.match(a.answer, /closed, so nothing more should be paid/);
  assert.equal((await po('Confirm order 5511 in department PARKS. PO number: 5511 Department: ROADS Status: Open', { po_number: '5511' })).status, 'record_mismatch');
});

test('shares are counted from groups, lists, exclusions and on-time counts', () => {
  const a = sla('On-time delivery as one figure over all orders. Site A: 200 orders, 30 late. Site B: 800 orders, 10 late. Target 95%. Did it comply?'); assert.equal(a.compliant, true); assert.match(a.answer, /960 of 1,000.*96% against a 95%/);
  const b = sla('A vendor promises at least 99.5% of calls succeed, pooled. The routes had 4, 990 and 6 attempts respectively, with 0, 6 and 0 failures. What uptime does it record?'); assert.equal(b.compliant, false); assert.equal(b.uptime_pct, 99.4);
  const c = sla('Call desk: 92% of calls answered in 20 seconds, ignoring callers who hang up within 5 seconds. 1100 calls came in, 100 were such quick hang-ups, 85 waited too long. Met or missed?'); assert.equal(c.compliant, false); assert.match(c.answer, /915 of 1,000 counted/);
  const d = sla('A desk received 20 tickets. The first answer arrived within 15 minutes on 18 tickets. The SLA requires a response within 15 minutes on at least 90% of tickets.'); assert.equal(d.compliant, true); assert.match(d.answer, /90% against a 90%/);
});
test('a pooled figure is not labelled with the first site', () => { assert.match(sla('Site A: 230 orders, 43 late. Site B: 950 orders, 7 late. Target 92% on time over all orders. Met?').answer, /^SLA MET: 1,130 of 1,180/); });
test('a target for each site is not judged on the pooled figure', () => { assert.notEqual(sla('Site A: 200 orders, 30 late. Site B: 800 orders, 10 late. Each site must reach 95%. Did it comply?').compliant, true); });
test('the credit band the uptime falls in is named', () => {
  const q = (h) => `Harbour Video pays credits on monthly uptime: no credit at 99.5% or more, a 5% credit from 99.0% up to but not including 99.5%, and a 20% credit below 99.0%. In February 2026 (28 days) it was down for a total of ${h} hours. Did it meet the 99.5% uptime level, and which credit applies?`;
  assert.match(sla(q(7)).answer, /20% credit applies/); assert.match(sla(q(5)).answer, /5% credit applies/); assert.match(sla(q(1)).answer, /No credit applies/);
});
test('a measured provider is held to the target the question names', () => {
  const m = { service: 'X', period: 'last 30 days', uptime_pct: 99.92, sla_target_pct: 99.9, compliant: true, downtime_minutes: 34.6, period_minutes: 43200, answer: '' };
  const a = againstAsked(m, 99.95); assert.equal(a.compliant, false); assert.equal(a.sla_target_pct, 99.95); assert.equal(a.allowed_downtime_minutes, 21.6); assert.match(a.answer, /own published target is 99.9%, which was met/);
  assert.equal(againstAsked(m, null), m); assert.equal(againstAsked(m, 99.9), m);
});

const sites = [{ url: 'https://www.google.com', uptimeDay: '100.00%', uptimeWeek: '100.00%', uptimeMonth: '99.90%', uptimeYear: '99.96%' }];
const git = (date = '2026-07-12T02:38:24Z') => async (url) => ({ ok: true, json: async () => (/api\.github/.test(url) ? [{ sha: 'abcdef0123456789', commit: { committer: { date } } }] : sites) });
test('Upptime questions are read from the summary committed at that time', async () => {
  const a = await answerUpptime({ question: "Assess the 24-hour uptime against the calendar-year-lookback reference for https://www.google.com, using Upptime's summary committed 2026-07-12T02:38:24Z." }, { fetcher: git() });
  assert.equal(a.uptime_pct, 100); assert.equal(a.sla_target_pct, 99.96); assert.equal(a.compliant, true); assert.match(a.answer, /100\.00%.*uptimeDay.*99\.96%.*uptimeYear.*commit abcdef0123/);
  const b = await answerUpptime({ question: "check the 2026-07-12T02:38:25Z publication's calendar-month-lookback result for https://www.google.com against the calendar-year-lookback reference reported alongside it." }, { fetcher: git() });
  assert.equal(b.compliant, false); assert.match(b.answer, /last one before the time asked/);
  const c = await answerUpptime({ question: 'Upptime summary committed 2026-07-13T02:38:24Z: 24-hour against calendar-year for https://www.google.com' }, { fetcher: async () => { throw new Error('down'); } });
  assert.equal(c.compliant, null); assert.match(c.answer, /could not be read/);
  assert.equal(readUpptime({ question: 'Did https://www.google.com meet 99.9% monthly uptime in May 2026?' }), null);
});

test('a captured body is read for its fields, empty values and errors', () => {
  const a = api('API schema check: HTTP 200, JSON {"id": "u1", "mag": null, "url": "https://x.example/u1"}. Verify status, structure, nullability.', { url: 'https://x.example/u1' });
  assert.equal(a.healthy, true); assert.match(a.answer, /3 fields.*mag is null here/);
  assert.equal(api('HTTP 200, JSON {"error": {"code": "badvalue", "info": "Unrecognized value"}}. Healthy?').healthy, false);
  assert.equal(api('HTTP 200, JSON {"id": 1, "url": . Verify.'), null);
});
test('a logged reply is held to the rule stated beside it', () => {
  const q = (body, code = 200) => `API monitor log, 22 December 2026: GET /count?format=geojson on host quakes.site.example answered ${code} with body ${body}. Rule: status must be 200, payload must be JSON holding maxAllowed (number) and count (number). Healthy?`;
  const a = api(q('{"count": 74, "maxAllowed": 20000}')); assert.equal(a.healthy, true); assert.match(a.answer, /stated rule is met/);
  assert.match(api(q('{"count": 74}')).answer, /maxAllowed is missing/); assert.match(api(q('{"count": "74", "maxAllowed": 1}')).answer, /count is string, not number/); assert.equal(api(q('{"count": 74, "maxAllowed": 1}', 500)).healthy, false);
});
test('what a status means is explained from the standard, without a verdict on any address', () => {
  assert.match(api('Per RFC 9110, a monitor POSTs to an endpoint and gets 405 Method Not Allowed. What header must accompany it, and does 405 mean the endpoint is missing?').answer, /Allow header.*not missing/);
  const g = api('Per the GraphQL-over-HTTP draft specification, a GraphQL response contains both a non-null data entry and an errors entry. What should a health check infer from an HTTP 200 alone?'); assert.match(g.answer, /partial success/); assert.equal(g.healthy, null);
  assert.equal(api('What does https://x.example/a return, is it 405?'), null);
});
test('an error in a body and a failed handshake are said plainly', () => {
  assert.equal(bodyError({ error: { code: 'badvalue', info: 'Unrecognized value' } }), 'badvalue: Unrecognized value');
  for (const v of [{ error: null }, { errors: [] }, { error: false }, { id: 1 }, [{ error: 'x' }]]) assert.equal(bodyError(v), null);
  assert.match(plainError({ code: 'EPROTO', message: 'write EPROTO C05:error:0A000102:SSL routines:ssl_choose_client_version:unsupported protocol:../x.c' }), /too old/);
});
test('a figure asked of a reserved name is unknown, while a plain up check still says it does not resolve', () => {
  const view = { is_up: false, url: 'https://cdn.site.example', error: 'the host name does not resolve', verdict: 'down', answer: 'No' };
  assert.equal(unknownPast({ question: 'give the mean combined connect and handshake time for cdn.site.example in US East' }, view).verdict, 'unknown');
  assert.equal(unknownPast({ question: 'Is cdn.site.example up?' }, view), null);
});
