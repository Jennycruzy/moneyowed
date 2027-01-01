import test from 'node:test';
import assert from 'node:assert/strict';
import { answerDisruption, portsIn, km } from '../src/disruption.js';
import { answerReturn } from '../src/returns.js';
import { answerFare } from '../src/fare.js';
const now = new Date('2027-01-01T12:00:00Z'), none = async () => { throw new Error('no lookup wanted'); }, d = (question, fetcher = none) => answerDisruption({ question }, { fetcher, now }), r = (question) => answerReturn({ question }, { now }), f = (question) => answerFare({ question }, { now });
const feed = '<AIRPORT_STATUS_INFORMATION><Update_Time>Fri Jan 1 12:00:00 2027 GMT</Update_Time><Program><ARPT>BZN</ARPT><Reason>low ceilings</Reason><End_Time>12:45 pm MST</End_Time></Program><Ground_Delay><ARPT>LAS</ARPT><Reason>wind</Reason><Avg>1 hour and 34 minutes</Avg><Max>3 hours and 3 minutes</Max></Ground_Delay><Airport><ARPT>LAX</ARPT><Reason>!LAX 05/277 LAX AD AP CLSD TO NON SKED TRANSIENT GA ACFT EXC 24HR PPR</Reason></Airport></AIRPORT_STATUS_INFORMATION>', faa = async () => ({ ok: true, text: async () => feed });
test('US airports are read from the FAA feed; a notice for private aircraft is not a closure', async () => {
  const a = await d('LAS', faa); assert.equal(a.disrupted, true); assert.equal(a.delay_minutes, 94); assert.match(a.answer, /GROUND DELAY AT LAS/); assert.match((await d('Is there a ground stop at BZN?', faa)).answer, /GROUND STOP AT BZN/);
  const x = await d('LAX', faa); assert.equal(x.disrupted, false); assert.match(x.answer, /private or military/); const e = await d('JFK', none); assert.equal(e.disrupted, null); assert.match(e.answer, /^NOT CHECKED/);
  const am = await d('AMS'); assert.equal(am.disrupted, null); assert.match(am.answer, /^NO LIVE STATUS/);
});
test('city lines are read from their operators, and a holiday timetable is not a disruption', async () => {
  const js = (o) => async () => ({ ok: true, json: async () => o }); assert.match((await d('London Underground Central line', js([{ name: 'Central', lineStatuses: [{ statusSeverity: 6, statusSeverityDescription: 'Severe Delays', reason: 'Central line: signal failure' }] }]))).answer, /^YES, THE CENTRAL LINE IS DISRUPTED: Severe Delays/);
  const al = (type, route) => js({ entity: [{ alert: { active_period: [{ start: 1 }], informed_entity: [{ route_id: route }], 'transit_realtime.mercury_alert': { alert_type: type }, header_text: { translation: [{ language: 'en', text: 'Text' }] } } }] });
  assert.equal((await d('NYC Subway M', al('Sunday Schedule', 'M'))).disrupted, false); assert.equal((await d('NYC Subway M', al('Delays', 'M'))).disrupted, true); assert.equal((await d('NYC Subway M', al('Delays', 'Q'))).status, 'good_service');
  assert.equal((await d('Chicago CTA Yellow Line', js({ CTARoutes: { TimeStamp: 'x', RouteInfo: [{ Route: 'Yellow Line', RouteStatus: 'Normal Service' }] } }))).disrupted, false); assert.equal((await d('MBTA Green-D', js({ data: [{ attributes: { effect: 'SHUTTLE', severity: 5, header: 'Shuttle buses', service_effect: 'Shuttle' } }] }))).disrupted, true);
});
test('what an airline owes, by rule, distance and delay', async () => {
  assert.deepEqual(portsIn('from Paris to New York').map((a) => a.iata), ['CDG', 'JFK']); assert.ok(Math.abs(km(...portsIn('LHR JFK')) - 5540) < 15);
  for (const [q, sum, cur] of [['My flight from Paris to New York arrived 5 hours late because of a technical fault. What am I owed?', 600, 'EUR'], ['BA117 from LHR to JFK arrived 3 hours 20 minutes late, how much compensation?', 260, 'GBP'], ['Ryanair flight DUB to STN delayed 3.5 hours, compensation for 2 passengers?', 500, 'EUR'], ['Lufthansa cancelled my flight FRA to MAD 5 days before departure. Compensation?', 250, 'EUR']]) { const a = await d(q); assert.equal(a.compensation, sum, q); assert.equal(a.compensation_currency, cur); }
  assert.match((await d('Flight MUC to ATH delayed 2 hours, compensation?')).answer, /^NO COMPENSATION/); assert.match((await d('Flight FRA to MAD cancelled with 20 days notice, compensation?')).answer, /^NO COMPENSATION/); assert.match((await d('Flight cancelled because of a snow storm, MUC to ATH, compensation?')).answer, /^PROBABLY NO/);
  assert.match((await d('Emirates flight DXB to FRA 6 hours late, compensation?')).answer, /^NO SET SUM/); assert.match((await d('I was bumped from a $300 domestic US flight and arrived 3 hours late. How much am I owed?')).answer, /^USD 1,200/); assert.equal((await d('Flight JFK to LAX delayed 2 hours, am I entitled to a refund?')).refund_due, false);
});
test('a return window from the policy given, with the fee, the last day and the two-step rule', async () => {
  const a = await r('Policy: returns within 30 days of delivery, 15% restocking fee on opened items. It was delivered 2026-12-10 and opened. I paid $200. Can I still return it?'); assert.equal(a.returnable, true); assert.equal(a.last_day, '2027-01-09'); assert.equal(a.refund, 170);
  const b = await r('For curtains delivered April 2, 2027 the retailer gives 28 calendar days after delivery to request a free return. The parcel must be mailed within 7 days after approval. Approval is immediate. May I request it on April 30 and mail it on May 7?'); assert.equal(b.return_window_days, 28); assert.equal(b.returnable, true); assert.match(b.answer, /in time/);
  assert.equal((await r('The jacket cost €120, return shipping fee €5.95, returned 10 days after delivery, policy 30 days. Refund amount?')).refund, 114.05); assert.equal((await r('Final sale dress, bought 3 days ago, returnable?')).returnable, false);
});
test('known shops: read at the shop or marked as not confirmed, and an unknown shop is never guessed', async () => {
  assert.equal((await r('I bought a lamp at IKEA 200 days ago and opened it. Can I return it?')).returnable, false); const z = await answerReturn({ retailer: 'Zappos' }, { now }); assert.equal(z.return_window_days, 60); assert.equal(z.verified, true);
  const w = await r('Walmart return window?'); assert.equal(w.verified, false); assert.match(w.answer, /NOT CONFIRMED/); const u = await answerReturn({ retailer: 'thepihut.com' }, { now }); assert.equal(u.return_window_days, null); assert.match(u.answer, /^NOT DECIDED/);
});
test('ticket terms: refund, change cost, free deadline, the 24-hour rule and an airline that cancels', async () => {
  const a = await f('Is the fare refundable and how much cash comes back after cancellation? Fare EUR 80, refundable with a cancellation penalty of EUR 12. Date change fee EUR 5. Separate booking fee EUR 9 is non-refundable.'); assert.equal(a.refundable, true); assert.equal(a.refund, 68); assert.equal(a.change_fee, 5);
  assert.equal((await f('Flex fare: change free until 24 hours before departure, then 70 dollars plus the fare difference. I change 10 hours before and the new fare is 45 dollars higher. What do I pay?')).amount_due, 115); assert.match((await f('I bought a JFK to AMS ticket directly from the airline 12 hours ago for departure 10 days from now. Can I cancel for a full refund?')).answer, /^YES, A FULL REFUND/);
  assert.match((await f('The airline cancelled my $350 non-refundable flight. Refund?')).answer, /^YES, THE FULL/); assert.equal((await f('Non-refundable fare of $400 including $62 in taxes. I cancel. What do I get back?')).refund, 62); assert.match((await f('Which bag is included in this booked fare?')).answer, /^THE RULES OF THIS TICKET/);
});
