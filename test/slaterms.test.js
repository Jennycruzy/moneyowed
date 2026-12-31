import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerTerms, termsView, readPeriod } from '../src/slaterms.js';

const ask = (question, extra = {}) => answerTerms({ question, ...extra }, { now: new Date('2026-12-24T12:00:00Z') });

test('downtime in an N-day month against a target', () => {
  const a = ask('Webhook Gateway had 52 minutes of unplanned downtime in a 31-day month. The SLA guarantees 99.9% availability. Was the SLA met?', { service: 'Webhook Gateway' });
  assert.equal(a.compliant, false);
  assert.equal(a.uptime_pct, 99.8835);
  assert.equal(a.sla_target_pct, 99.9);
  assert.equal(a.checks[0].allowed_downtime_minutes, 44.64);
  assert.equal(a.checks[0].margin_minutes, -7.36);
  assert.match(a.answer, /^SLA NOT MET: Webhook Gateway over a 31-day month delivered 99\.8835% uptime against a 99\.9% target\./);
});

test('a named month uses its real length, leap years included', () => {
  assert.equal(readPeriod('in February 2024').minutes, 29 * 1440);
  assert.equal(readPeriod('during February 2026').minutes, 28 * 1440);
  assert.equal(readPeriod('Q3 2026').minutes, 92 * 1440);
  const a = ask('Sundby Optics promises 99.5% monthly uptime. In July 2026 its storefront API was down for 3 hours 12 minutes. Did it meet the SLA?');
  assert.equal(a.compliant, true);
  assert.equal(a.uptime_pct, 99.5699);
});

test('a stated measured uptime is compared as stated', () => {
  const a = ask('Orchard Row search cluster recorded 99.87% uptime in May 2026 against a 99.9% uptime SLA. Is it compliant?');
  assert.equal(a.compliant, false);
  assert.equal(a.uptime_pct, 99.87);
  assert.equal(a.sla_target_pct, 99.9);
  const b = ask('Target: 99.0% availability. Actual availability for February 2024: 99.2%. Met or missed?');
  assert.equal(b.compliant, true);
  assert.equal(b.sla_target_pct, 99);
});

test('several outages are added; excluded maintenance inside the total is taken out', () => {
  const a = ask('The payments API has a 99.95% availability target. During a 30-day period there were three outages of 12, 18 and 25 minutes, of which the 25 minutes was scheduled maintenance, excluded under the SLA. Compliant?');
  assert.equal(a.checks[0].downtime_minutes, 30);
  assert.equal(a.uptime_pct, 99.9306);
  assert.equal(a.compliant, false);
});

test('a stated total is not added to its parts', () => {
  const a = ask('Northwind CDN: SLA 99.99% per calendar quarter. Q3 2026 downtime totalled 9 minutes across two incidents (4 minutes and 5 minutes). SLA met?');
  assert.equal(a.checks[0].downtime_minutes, 9);
  assert.equal(a.compliant, true);
});

test('a clock range on one day is an outage', () => {
  const a = ask('Our hosting provider guarantees 99.9% uptime. The site was unavailable from 02:10 to 03:05 UTC on one day in a 30-day month, with no other outages. Did they breach the SLA?');
  assert.equal(a.checks[0].downtime_minutes, 55);
  assert.equal(a.compliant, false);
});

test('zero downtime is 100%', () => {
  const a = ask('Helio Mail reported zero downtime in June 2026; its SLA is 99.95%. Compliant?');
  assert.equal(a.uptime_pct, 100);
  assert.equal(a.compliant, true);
});

test('resolution and response limits', () => {
  const a = ask('Did the API hold 99.9% uptime last month and meet the 4-hour resolution SLA on P1 incidents? Measured uptime was 99.93% and the single P1 incident was resolved in 5 hours 20 minutes.');
  assert.equal(a.uptime_pct, 99.93);
  assert.equal(a.compliant, false);
  assert.deepEqual(a.checks.map((c) => [c.check, c.met]), [['uptime', true], ['time', false]]);
  const b = ask('The contract requires P2 tickets to be resolved within 8 business hours. A P2 ticket opened Monday was resolved after 6 hours. Compliant?');
  assert.equal(b.compliant, true);
});

test('a share of tickets against a percentage target', () => {
  const a = ask('Support SLA: 95% of P1 tickets must get a first response within 1 hour. Last month 182 of 200 P1 tickets were answered within the hour. Was the SLA met?');
  assert.equal(a.compliant, false);
  assert.equal(a.checks[0].share_pct, 91);
});

test('latency limit against the measured figure', () => {
  const a = ask('API latency: the SLO requires p95 latency under 300 ms over the last 24 hours. Measured p95 was 340 ms. Is the service compliant?');
  assert.equal(a.compliant, false);
  assert.deepEqual([a.checks[0].limit_ms, a.checks[0].actual_ms], [300, 340]);
});

test('missing facts are named, never filled in', () => {
  const a = ask('Is the checkout service compliant with its SLA for last week?');
  assert.equal(a.compliant, null);
  assert.equal(a.uptime_pct, null);
  assert.equal(a.has_figures, false);
  const b = ask('The service had 2 hours of downtime. Was the SLA met?');
  assert.equal(b.compliant, null);
  assert.match(b.answer, /^SLA NOT ASSESSED: the service cannot be judged because the question does not give the SLA uptime target \(a percentage\); the length of the period/);
  const c = ask('The SLA is 99.9% uptime. Was it met in May 2026?');
  assert.equal(c.compliant, null);
  assert.match(c.answer, /measured uptime, or the minutes of downtime/);
});

test('downtime longer than the period is refused as inconsistent', () => {
  const a = ask('The SLA promises 99.9% uptime; downtime was 1,500 hours in a 30-day month.');
  assert.equal(a.compliant, null);
  assert.match(a.answer, /consistent figures/);
});

test('a bare month is taken as 30 days and says so', () => {
  const a = ask('A database service was down 45 minutes this month. Was the SLA of 99.9% met?');
  assert.equal(a.uptime_pct, 99.8958);
  assert.equal(a.compliant, false);
  assert.match(a.assumptions.join(' '), /30 days/);
});

test('a credit percentage is not read as an uptime figure', () => {
  const a = ask('The SLA guarantees 99.9% uptime with a 10% service credit if missed. Downtime was 20 minutes in a 30-day month. Met?');
  assert.equal(a.sla_target_pct, 99.9);
  assert.equal(a.compliant, true);
});

test('the short view carries the five standard fields and one answer', () => {
  const v = termsView(ask('Webhook Gateway had 52 minutes of unplanned downtime in a 31-day month. The SLA guarantees 99.9% availability.', { service: 'Webhook Gateway' }));
  assert.deepEqual(Object.keys(v), ['service', 'period', 'uptime_pct', 'sla_target_pct', 'compliant', 'answer']);
  assert.equal(v.answer, 'SLA NOT MET: Webhook Gateway over a 31-day month delivered 99.8835% uptime against a 99.9% target.');
});

test('figures arriving only in the service and period fields are still read', () => {
  const a = answerTerms({ service: 'Webhook Gateway, 52 minutes of downtime, 99.9% SLA', period: '31-day month' });
  assert.equal(a.compliant, false);
  assert.equal(a.uptime_pct, 99.8835);
});

test('what the contract counts as unavailable is counted, over a stated number of hours', () => {
  const a = ask('A kiln hosting contract counts any hour below target heat as unavailable. During 720 June hours, 6 hours were below heat and 3 hours lost power; these were separate. The minimum is 99%. Compliant?');
  assert.equal(a.uptime_pct, 98.75); assert.equal(a.compliant, false);
});

test('hit ratio and error rate are checked from counts, never reported as uptime', () => {
  const a = ask('Check the CDN SLA requiring BOTH (a) Cache Hit Ratio >= 90.0% AND (b) 5xx error rate <= 0.10%. Monthly telemetry: 1,000,000 requests total, 930,000 cache hits, 2,000 HTTP 5xx responses.', { service: 'CDN' });
  assert.equal(a.compliant, false); assert.equal(a.uptime_pct, null); assert.equal(a.sla_target_pct, null);
  assert.match(a.lead, /5xx error rate of 0\.2%/);
});

test('a fix that runs on from a workaround is timed from the start', () => {
  const q = (n) => `The contract wants a permanent fix in 300 minutes and says a workaround does not stop the clock. The workaround came after 90 minutes, the permanent fix ${n} minutes after that. Did it comply?`;
  const ok = ask(q(180)), bad = ask(q(240));
  assert.equal(ok.compliant, true); assert.equal(ok.checks[0].actual_minutes, 270);
  assert.equal(bad.compliant, false); assert.match(bad.lead, /330 minutes against a 300-minute limit/);
});

test('an exact date range is the period', () => {
  const a = ask('2026-11-01 00:00 UTC to 2026-11-11 00:00 UTC exclusive. 20 minutes down. No exclusions. Compare unrounded uptime against 99.90%.');
  assert.equal(a.uptime_pct, 99.8611); assert.equal(a.compliant, false);
});

test('maintenance terms: allowance, notice and the unplanned outage are told apart', () => {
  const q = (m, how, out) => `An SLA specifies 99.9% uptime with scheduled maintenance excluded (max 3 hrs/month with 72h notice). The actual month had ${m} min of ${how} scheduled maintenance and ${out} min of unplanned outage.`;
  const ok = ask(q(120, 'properly noticed', 30));
  assert.equal(ok.compliant, true); assert.equal(ok.checks[0].downtime_minutes, 30);
  assert.equal(ask(q(200, 'properly noticed', 30)).checks[0].downtime_minutes, 50);
  assert.equal(ask(`${q(120, '', 30)} The maintenance was done without notice.`).checks[0].downtime_minutes, 150);
});

test('maintenance counts as downtime when the warning given is shorter than the terms ask for', () => {
  const a = ask('Quayline Bookings API has a 99.95% monthly availability SLA. Planned maintenance is left out of the downtime only if customers were told at least 5 days ahead. In June 2026 (30 days) the Quayline Bookings API had two unplanned outages of 11 and 7 minutes, plus 45 minutes of planned maintenance announced 3 days ahead. Did it meet its SLA?');
  assert.equal(a.compliant, false); assert.equal(a.uptime_pct, 99.8542); assert.match(a.lead, /announced 3 days ahead and the terms ask for at least 5 days/);
  const b = ask('Target 99.9% monthly. Planned work is excluded with a minimum of 7 days warning. April (30 days): 10 minutes unplanned downtime, and 2 hours of planned work that customers were told about 9 days before. Met?');
  assert.equal(b.compliant, true); assert.equal(b.uptime_pct, 99.9769);
  // a notice period that is only named, with no notice given, changes nothing
  assert.equal(ask('Acme API 99.9% uptime SLA, 30-day month, downtime 40 minutes, with 5 days notice required for maintenance. Was it met?').uptime_pct, 99.9074);
});
test('incidents listed with the minutes each stayed open are added up', () => {
  const a = ask('Was the 99.99% uptime commitment kept? Period 2026-05-01 to 2026-05-31 UTC. The status page lists these incidents in the period: "Errors in Seoul" (2026-05-01, 0 min open); "Elevated errors" (2026-05-08, 321 min open); "Errors in Stockholm" (2026-05-28, 60 min open). State the measured uptime.');
  assert.equal(a.compliant, false); assert.equal(a.uptime_pct, 99.1465); assert.match(a.lead, /0 \+ 321 \+ 60 = 381/);
  // an open ticket is not an outage
  assert.equal(ask('Service X has a 99.5% SLA. In a 30-day month it was down 3 hours. The ticket stayed open 2 days. Met?').uptime_pct, 99.5833);
});

test('a stated month length, a share of tickets given as "of N, K", and downtime inside excluded maintenance', async () => {
  const { answerTerms } = await import('../src/slaterms.js');
  const up = (q) => { const a = answerTerms({ question: q }); return [a.answer.split(':')[0], (a.checks.find((c) => c.check === 'uptime') || {}).measured_pct ?? (/(\d+(?:\.\d+)?)%/.exec(a.answer) || [])[1]]; };
  assert.match(answerTerms({ question: 'SLA: 99.95% monthly uptime. The month had 31 days and total downtime was 30 minutes. Was the SLA met?' }).answer, /^SLA NOT MET: .* 31-day month delivered 99\.9328% uptime against a 99\.95% target/);
  assert.match(answerTerms({ question: 'Uptime commitment 99.9%. The billing period was 28 days and the service was down for 35 minutes in total. Met?' }).answer, /^SLA MET: .*99\.9132%/);
  assert.match(answerTerms({ question: 'Target 99.99% availability. A month of 30 days, with 10 minutes of downtime. Did they meet it?' }).answer, /^SLA NOT MET: .*99\.9769%/);
  assert.match(answerTerms({ question: 'Response SLA: 90% of tickets must get a first reply within 4 hours. Of 412 tickets, 380 got a reply within 4 hours. Met?' }).answer, /^SLA MET: .*92\.233% within the limit against a 90% target/);
  assert.match(answerTerms({ question: 'The contract says 95% of incidents are resolved within 8 hours. Out of 240 incidents last month, only 221 were resolved in time. Compliant?' }).answer, /^SLA NOT MET: .*92\.0833%/);
  assert.match(answerTerms({ question: 'SLA: 98% of calls answered within 30 seconds. 4,905 calls out of 5,000 were answered in that time. Was it met?' }).answer, /^SLA MET: .*98\.1%/);
  assert.match(answerTerms({ question: 'In February 2028 there were two outages: one of 1 hour 12 minutes and one of 47 minutes, of which 20 minutes fell inside an excluded maintenance window. The SLA is 99.8% uptime for the calendar month. Met?' }).answer, /^SLA NOT MET: .*99\.7629% uptime against a 99\.8% target/);
  assert.match(answerTerms({ question: 'June 2026: total downtime 90 minutes, of which 60 minutes were during the agreed maintenance window, which the SLA excludes. Target 99.9%. Met?' }).answer, /^SLA MET: .*99\.9306%/);
  // a plain length of downtime in days stays downtime, and "380 of 412" as before
  assert.match(answerTerms({ question: 'Target 99% uptime over a 30-day month. The service was down for 2 days. Met?' }).answer, /^SLA NOT MET: .*93\.3333%/);
  assert.match(answerTerms({ question: '95% of tickets within 1 hour; 182 of 200 made it. Met?' }).answer, /^SLA NOT MET: .*91%/);
});
