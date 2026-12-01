import test from 'node:test';
import assert from 'node:assert/strict';
import { prepayCheck, prepayText, closedPeriods } from '../src/prepay.js';
import { listCards, checkCard, getPlan } from '../src/cards.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const card = {
  vendor: 'jira', name: 'Jira', sla_url: 'https://www.atlassian.com/legal/sla',
  plans: [{ plan: 'premium', label: 'Jira Premium', period: 'month', services: [{ service: 'Jira', threshold_pct: 99.9, threshold_quote: 'Premium 99.9%' }] },
    { plan: 'enterprise', label: 'Jira Enterprise', period: 'month', services: [{ service: 'Jira', threshold_pct: 99.95, threshold_quote: 'Enterprise 99.95%' }] }],
  no_sla_plans: [{ plan: 'standard', label: 'Jira Standard', quote: 'Jira (Premium and Enterprise)' }],
};
const met = (period) => ({ id: `id-${period}`, code: 'NOT_OWED', period, services: [{ service: 'Jira', uptime_pct: 100, threshold_pct: 99.9, covered_minutes: 0, credit_pct: 0 }] });
const missed = (period) => ({ id: `id-${period}`, code: 'OWED', period, services: [{ service: 'Jira', uptime_pct: 99.8, threshold_pct: 99.9, covered_minutes: 80, credit_pct: 10 }] });
const io = ({ c = card, check = met, pay } = {}) => {
  const calls = [];
  return { calls, pay, getJson: async () => { if (!c) throw new Error('VENDOR_NOT_COVERED: no rule card'); return c; },
    postJson: async (_p, b) => { calls.push(b.period); return check(b.period); } };
};

test('closed periods: newest first, months and quarters', () => {
  assert.deepEqual(closedPeriods('month', 3, NOW), ['2026-10', '2026-09', '2026-08']);
  assert.deepEqual(closedPeriods('month', 2, new Date('2026-01-05T00:00:00Z')), ['2025-12', '2025-11']);
  assert.deepEqual(closedPeriods('quarter', 2, NOW), ['2026-Q3', '2026-Q2']);
});

test('a plan with no SLA is blocked with the vendor quote, before any check is run', async () => {
  const x = io();
  const r = await prepayCheck({ vendor: 'jira', plan: 'standard', amount: 900 }, x, { now: NOW });
  assert.equal(r.decision, 'BLOCK');
  assert.equal(r.quote, 'Jira (Premium and Enterprise)');
  assert.deepEqual(r.plans_with_sla.map((p) => p.plan), ['premium', 'enterprise']);
  assert.equal(x.calls.length, 0);
  assert.equal(r.payment, undefined);
  assert.match(prepayText(r), /^DO NOT PAY: Jira/);
});

test('a vendor that kept its promise is allowed; nothing is paid without a payment method; watch entry returned', async () => {
  const x = io();
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 2000 }, x, { now: NOW });
  assert.equal(r.decision, 'ALLOW');
  assert.deepEqual(x.calls, ['2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05']);
  assert.deepEqual(r.payment, { status: 'NOT_PAID', why: 'your payment for this plan was not sent: no payment method connected' });
  assert.deepEqual(r.watch, { vendor: 'jira', plan: 'premium', spend: 2000 });
});

test('allowed purchase goes through the connected payment method once', async () => {
  const paid = [];
  const x = io({ pay: async (p) => { paid.push(p); return { status: 'PAID', reference: 'tx1' }; } });
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 2000 }, x, { now: NOW });
  assert.equal(paid.length, 1);
  assert.equal(paid[0].amount_usd, 2000);
  assert.equal(r.payment.reference, 'tx1');
});

test('missed in 3 of 6 months: blocked and never paid', async () => {
  const paid = [];
  const bad = new Set(['2026-10', '2026-08', '2026-06']);
  const x = io({ check: (p) => (bad.has(p) ? missed(p) : met(p)), pay: async (p) => { paid.push(p); return { status: 'PAID' }; } });
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 2000 }, x, { now: NOW });
  assert.equal(r.decision, 'BLOCK');
  assert.equal(r.missed, 3);
  assert.equal(paid.length, 0);
  assert.match(r.reason, /3 of the last 6 months \(2026-10, 2026-08, 2026-06\)/);
});

test('missed in 2 of 6 months: allowed, with the misses named', async () => {
  const bad = new Set(['2026-10', '2026-07']);
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium' }, io({ check: (p) => (bad.has(p) ? missed(p) : met(p)) }), { now: NOW });
  assert.equal(r.decision, 'ALLOW');
  assert.match(r.reason, /2 of the last 6 months/);
  assert.equal(r.payment.why, 'your payment for this plan was not sent: no amount given');
});

test('hold: unknown vendor, unknown plan, several plans and none named, cloud without regions, too little record, changed terms', async () => {
  assert.equal((await prepayCheck({ vendor: 'acme', plan: 'pro' }, io({ c: null }), { now: NOW })).decision, 'HOLD');
  assert.match((await prepayCheck({ vendor: 'jira', plan: 'gold' }, io(), { now: NOW })).reason, /no plan "gold"/);
  assert.match((await prepayCheck({ vendor: 'jira' }, io(), { now: NOW })).reason, /say which one/);
  const cloud = { ...card, no_sla_plans: [], plans: [{ ...card.plans[0], per_region: true }] };
  assert.match((await prepayCheck({ vendor: 'aws', plan: 'premium' }, io({ c: cloud }), { now: NOW })).reason, /which regions/);
  const few = (p) => { if (p < '2026-09') throw new Error('NO_HISTORY: no records'); return met(p); };
  assert.match((await prepayCheck({ vendor: 'jira', plan: 'premium' }, io({ check: few }), { now: NOW })).reason, /Only 2 of the last 6 months/);
  const changed = () => { throw new Error('TERMS_CHANGED: Jira: rule card failed its check (x).'); };
  assert.match((await prepayCheck({ vendor: 'jira', plan: 'premium' }, io({ check: changed }), { now: NOW })).reason, /changed its SLA text/);
});

test('every no-SLA plan on the real cards is backed by a quote in the stored SLA text', () => {
  const cards = listCards().filter((c) => c.no_sla_plans);
  assert.ok(cards.length >= 7);
  for (const c of cards) assert.deepEqual(checkCard(c, new URL('../data/sla', import.meta.url).pathname), [], c.vendor);
  assert.throws(() => getPlan(cards.find((c) => c.vendor === 'prisma'), 'starter'), /Prisma Starter has no SLA/);
});
