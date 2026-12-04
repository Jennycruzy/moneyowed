import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastPeriods, renewalPack } from '../src/renewal.js';

test('the last twelve complete months, or the last four complete quarters', () => {
  const now = new Date('2026-12-04T00:00:00Z');
  const m = lastPeriods('month', 12, now);
  assert.equal(m.length, 12); assert.equal(m[0], '2025-12'); assert.equal(m[11], '2026-11');
  assert.deepEqual(lastPeriods('quarter', 12, now), ['2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3']);
  assert.deepEqual(lastPeriods('quarter', 12, new Date('2026-02-01T00:00:00Z')), ['2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4']);
});

const card = { vendor: 'acme', name: 'Acme', sla_url: 'https://acme.example/sla', sla_texts: [{ file: 'a.txt', history: [{ replaced: '2026-06-02' }] }],
  plans: [{ plan: 'pro', label: 'Acme Pro', period: 'month', customer_must_request: true, claim: { days_after_period_end: 15, quote: 'within fifteen days after the end of the month' }, cap: { pct_of_fee: 30, quote: 'credits will not exceed 30% of fees' },
    services: [{ service: 'API', threshold_pct: 99.9, threshold_quote: 'API available 99.9% of the time', scope_quote: 'API requests only' }] }] };
const svc = (uptime, credit, minutes) => ({ service: 'API', uptime_pct: uptime, threshold_pct: 99.9, credit_pct: credit, covered_minutes: minutes, incidents: minutes ? [{ in_scope: true }] : [] });
const run = ({ period }) => {
  if (period === '2025-12') { const e = new Error('We hold no Acme history yet.'); e.code = 'NO_HISTORY'; throw e; }
  if (period === '2026-03') return { code: 'WINDOW_CLOSED', owed_services: ['API'], credit_usd_total: 100, last_day: '2026-04-15', services: [svc(99.5, 10, 216)] };
  if (period === '2026-11') return { code: 'OWED', owed_services: ['API'], credit_usd_total: 300, last_day: '2026-12-15', services: [svc(94, 30, 2592)] };
  return { code: 'NOT_OWED', owed_services: [], credit_usd_total: 0, services: [svc(100, 0, 0)] };
};

test('the year: missed periods, credits still claimable and past their window, and the clauses with what the year shows', () => {
  const k = renewalPack({ vendor: 'acme', spend: 1000, card, run, now: new Date('2026-12-04T00:00:00Z') });
  assert.equal(k.from, '2025-12'); assert.equal(k.to, '2026-11');
  assert.equal(k.rows[0].code, 'NO_HISTORY'); assert.match(k.rows[0].note, /no Acme history/);
  assert.deepEqual(k.summary, { periods_held: 11, periods_missed: 2, covered_minutes: 2808, credits_usd: 400, still_claimable_usd: 300, lost_usd: 100, still_claimable: [{ period: '2026-11', last_day: '2026-12-15', credit_usd: 300 }] });
  const by = Object.fromEntries(k.points.map((x) => [x.clause, x]));
  assert.match(by['Credits are paid only if you ask'].year, /1 of the 2 missed months are past their claim window: if they were not claimed, \$100.00/);
  assert.match(by['15-day window to claim'].ask, /60 days/);
  assert.match(by['Credits capped at 30% of the fee'].year, /reached/);
  assert.match(by['Promise of 99.9% uptime'].year, /Worst month: 2026-11, 94%/);
  assert.equal(by['What counts as down'].quote, 'API requests only');
  assert.match(by['The SLA page changed'].year, /2026-06-02/);
});

test('a vendor that kept its promise all year: no credits, and the point says so', () => {
  const k = renewalPack({ vendor: 'acme', card, run: () => ({ code: 'NOT_OWED', owed_services: [], credit_usd_total: null, services: [svc(100, 0, 0)] }), now: new Date('2026-12-04T00:00:00Z') });
  assert.equal(k.summary.periods_missed, 0); assert.equal(k.summary.credits_usd, 0);
  assert.match(k.points[0].year, /No missed period/);
});
