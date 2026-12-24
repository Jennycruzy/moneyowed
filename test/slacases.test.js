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
test('clock times on two dates or in business hours are not guessed', () => {
  assert.equal(slaCase('Opened 09:10 on 3 March 2026, restored 10:00 on 5 March 2026. Restore within 4 hours.'), null);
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
