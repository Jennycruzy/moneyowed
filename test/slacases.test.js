import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerTerms } from '../src/slaterms.js';
import { slaCase } from '../src/slacases.js';
const ask = (question, extra = {}) => answerTerms({ question, ...extra }, { now: new Date('2026-12-24T12:00:00Z') });

test('clock times of one incident are timed, past midnight too', () => {
  const q = (r, f) => `Fernhill Desk SLA, incident of 9 March 2026: opened 22:40, first response ${r}, service restored ${f}. Respond within 15 minutes, restore within 3 hours. Which were met?`;
  const ok = ask(q('22:50', '01:10')); assert.equal(ok.compliant, true); assert.match(ok.lead, /response took 10 minutes.*restore took 2 h 30 min/);
  const late = ask(q('23:00', '02:00')); assert.equal(late.compliant, false); assert.match(late.lead, /missed by 5 minutes/); assert.match(late.lead, /missed by 20 minutes/);
});
test('clock times on two dates are timed across them; business hours are not guessed', () => {
  assert.equal(slaCase('Opened 09:10 on 3 March 2026, restored 10:00 on 5 March 2026. Restore within 4 hours.').checks[0].actual_minutes, 2930);
  assert.equal(slaCase('Opened 16:50, restored 09:30. Restore within 4 business hours.'), null);
});
test('a target for every day is judged on the day, not the month', () => {
  const q = (m) => ask(`Tallow Storage SLA: at least 99.5% availability on each day. In June 2026 every day was clean except day 12, with ${m} minutes down. Any breach?`);
  assert.equal(q(9).compliant, false); assert.equal(q(9).uptime_pct, 99.375); assert.equal(q(5).compliant, true);
});
test('waiting time that stops the clock is taken off', () => {
  const q = (l) => ask(`One ticket remained open for 500 minutes. The resolution clock stops for two non-overlapping waits lasting 100 and 170 minutes. A ticket meets SLA at ${l} active minutes or less. Met?`);
  assert.match(q(200).lead, /leaves 230 active minutes against a 200-minute limit, 30 over/); assert.equal(q(230).compliant, true);
});
test('several signed limits are each matched to their own figure', () => {
  const a = ask('The carrier SLA promises `packet loss < 0.2%` and `latency < 30 ms`. Probes show `0.3% loss` and `21 ms RTT`. Status?');
  assert.equal(a.compliant, false); assert.match(a.lead, /0\.3% against less than 0\.2%, missed/); assert.match(a.lead, /21 ms against less than 30 ms, met/);
  assert.match(ask('Delivery SLA: Target OTIF >= 96%; actuals = 294 shipments on time in full out of 300 total.').lead, /294 of 300 = 98%.*met/);
  assert.equal(slaCase('The SLA promises packet loss < 0.2%. No probe result is given.'), null);
});
test('planned minutes counted "of them" come off, and a restated period is not a repair time', () => {
  const a = ask('SLA: 99.5% uptime for the billing queue over 30 days, planned maintenance excluded. It was down 230 minutes, 50 of them planned maintenance. Met?');
  assert.equal(a.uptime_pct, 99.5833); assert.equal(a.compliant, true);
  const b = ask('Contract review for Sync Relay: 30-day month (43,200 min), promises 99.9% availability plus 4h P1 resolution. Recorded 20 min unplanned downtime; 2 P1 incidents resolved in 1.5h, 3.5h. Pass?');
  assert.equal(b.compliant, true); assert.doesNotMatch(b.lead, /720/);
});
test('dated start and finish: the waits that do not count come off, business hours are not guessed', () => {
  const q = (end) => `Kestrel Backup must resolve P2 tickets within 24 hours of creation. Weekends and nights count, but time spent waiting for the customer does not. A ticket was created on 9 September 2026 at 21:15 UTC and resolved on 11 September 2026 at ${end} UTC. It was waiting for the customer from 08:00 to 12:30 UTC on 10 September. Met?`;
  const late = ask(q('02:40')); assert.equal(late.compliant, false); assert.match(late.lead, /24 h 55 min/); assert.match(late.lead, /55 minutes over/);
  assert.equal(ask(q('01:30')).compliant, true);
  assert.equal(ask('P1 raised at 23:10 UTC on 30 June 2026 and restored at 03:25 UTC on 1 July 2026. Restore within 4 hours.').compliant, false);
  assert.equal(slaCase('Opened on 4 May 2026 at 16:00 and resolved on 5 May 2026 at 11:00. Resolution within 8 business hours.'), null);
  assert.equal(slaCase('Opened on 4 May 2026 at 16:00 and resolved on 5 May 2026 at 11:00. It waited for parts. Resolution within 8 hours.'), null);
});
test('two servers sharing the load are down only together; two that are both needed are down with either', () => {
  const a = ask('Two servers share the traffic. Over 24 hours server A was offline 76 minutes, server B 109 minutes, and both at once for 10 of those minutes. The service is down only while both are offline. The target is 99.5%.');
  assert.equal(a.compliant, false); assert.equal(a.uptime_pct, 99.3056); assert.equal(a.checks[0].downtime_minutes, 10);
  assert.equal(ask('Our service needs both nodes. Over 24 hours node A was down 20 minutes, node B 15 minutes, both together for 5 minutes. Target 98%.').uptime_pct, 97.9167);
});
test('the downtime a target allows is not an outage, and pre-announced maintenance is not counted', () => {
  const a = ask('Target 99.95% monthly (31-day month = 44,640 minutes -> max 22.32 min unscheduled downtime). Recorded incidents: 14 min unscheduled outage + 45 min pre-announced maintenance inside contract maintenance window.');
  assert.equal(a.compliant, true); assert.equal(a.uptime_pct, 99.9686);
  assert.equal(ask('Contract allows 43.2 minutes of downtime a month (99.9%). In a 30-day month the portal was down 51 minutes.').uptime_pct, 99.8819);
});

test('a percentile is read from the list, a receipt is not a reply, and unanswered tickets count as missed', () => {
  const p = slaCase('SLA: 95th-percentile response under 300 ms, nearest-rank method. 20 sampled requests, in ms: 120, 135, 128, 142, 150, 133, 160, 171, 139, 145, 155, 168, 149, 137, 158, 162, 144, 152, 310, 2400.'); assert.equal(p.compliant, false); assert.equal(p.checks[0].actual, 310);
  assert.equal(slaCase('p90 under 300 ms by linear interpolation. 5 requests, in ms: 100, 120, 130, 140, 900.'), null); assert.equal(slaCase('p95 under 300 ms. 9 requests, in ms: 100, 120, 130, 140, 900.'), null);
  const h = slaCase('P1 SLA (15-min first response, 24/7): Ticket opened 2026-12-16 02:10Z; automated bot reply sent at 02:10Z; first human engineer triage sent at 02:38Z.'); assert.equal(h.checks[0].actual_minutes, 28); assert.equal(h.compliant, false);
  const u = slaCase('The team handled 360 tickets in January 2026. First replies came late on 7, and another 13 were closed without any reply. Late and unanswered tickets both miss the one-hour promise. The SLA asks for 98%.'); assert.equal(u.checks[0].share_pct, 94.4444); assert.equal(u.compliant, false);
});
test('replies, unanswered tickets and percentiles are read in ordinary wording', () => {
  assert.equal(slaCase('SLA: the first reply by a person to a P1 ticket is due within 15 minutes. An automated receipt went out at 09:01, the ticket was opened at 09:00 and an engineer replied at 09:28. Met?').checks[0].actual_minutes, 28);
  assert.equal(slaCase('SLA: 98% of tickets answered on time. 360 tickets, 7 answered late, 13 never answered. Met?').checks[0].share_pct, 94.4444); assert.equal(slaCase('Of 500 support tickets this month, 12 were answered late and 8 were never answered. The SLA is 95% on time. Met?').compliant, true);
  assert.equal(slaCase('Target 95% within one hour. 200 tickets, 4 answered late. Unanswered tickets do not count, 3 unanswered. Met?'), null); assert.equal(slaCase('p99 must stay below 1 second. Readings (ms): 200, 210, 220, 230, 1200. Met?').compliant, false);
});
