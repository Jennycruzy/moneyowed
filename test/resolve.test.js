import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveComplaint, numberGuard, templateReply, relativePeriod } from '../src/resolve.js';

const vendors = [
  { vendor: 'jira', name: 'Jira', plans: [{ plan: 'premium', label: 'Jira Premium', period: 'month' }, { plan: 'enterprise', label: 'Jira Enterprise', period: 'month' }] },
  { vendor: 'gcp', name: 'Google Cloud', plans: [{ plan: 'standard', label: 'Google Cloud', period: 'month', per_region: true }], regions: ['us-central1', 'europe-west1'] },
];
const check = { id: 'abc', code: 'OWED', vendor_name: 'Jira', plan_label: 'Jira Premium', period: '2026-10', credit_usd_total: 250, last_day: '2026-11-15',
  services: [{ service: 'Jira', uptime_pct: 98.97, threshold_pct: 99.9, covered_minutes: 445, credit_pct: 25 }] };
const fakeIo = (reads, reply, calls = []) => {
  let n = 0;
  return { api: 'https://x', today: '2026-12-01', calls,
    llm: async () => ({ content: n++ === 0 ? JSON.stringify(reads) : reply, cost_usd: 0.001, model: 'test' }),
    getJson: async (p) => { calls.push(p); if (p === '/api/vendors') return vendors; if (p === '/api/cards/jira') return { no_sla_plans: [{ plan: 'standard', label: 'Jira Standard', quote: 'Jira (Premium and Enterprise)' }] }; throw new Error(p); },
    postJson: async (p, b) => { calls.push([p, b]); return check; } };
};

test('a complete message is decided by the check, and a reply with only its numbers is kept', async () => {
  const calls = [];
  const r = await resolveComplaint('Jira Premium down in October 2026, we pay $1,000 a month', fakeIo({ vendor: 'jira', plan: 'premium', period: '2026-10', spend_usd: 1000 }, 'You are owed $250 (25%). Jira was at 98.97% against 99.9%. Claim by 2026-11-15. Customer Support', calls));
  assert.equal(r.decision, 'ENTITLED');
  assert.equal(r.facts.credit_usd, 250);
  assert.equal(r.reply_source, 'model');
  assert.deepEqual(calls[1], ['/api/check', { vendor: 'jira', plan: 'premium', period: '2026-10', spend: 1000, regions: undefined, evidence: 'none' }]);
});

test('a reply that changes a number or a date is replaced by the fixed text', async () => {
  const r = await resolveComplaint('...', fakeIo({ vendor: 'jira', plan: 'premium', period: '2026-10', spend_usd: 1000 }, 'You are owed $260. Claim by 2026-11-16.'));
  assert.equal(r.reply_source, 'fixed');
  assert.deepEqual(r.guard.unexpected.sort(), ['2026-11-16', '260']);
  assert.match(r.reply, /\$250 \(25% of the bill\)/);
  assert.match(r.reply, /2026-11-15/);
});

test('a plan with no SLA, a vendor not covered, and a missing month are never sent to the check', async () => {
  const calls = [];
  const a = await resolveComplaint('Jira Standard down last month', fakeIo({ vendor: 'jira', plan: 'standard', period: '2026-11' }, 'No credit. Customer Support', calls));
  assert.equal(a.decision, 'NO_SLA'); assert.equal(a.facts.quote, 'Jira (Premium and Enterprise)');
  const b = await resolveComplaint('Zoom down', fakeIo({ vendor: null, vendor_named: 'Zoom', period: '2026-10' }, 'A person will review. Customer Support', calls));
  assert.equal(b.decision, 'NOT_COVERED');
  const c = await resolveComplaint('Jira Premium down lately', fakeIo({ vendor: 'jira', plan: 'premium', period: null }, 'Which month? Customer Support', calls));
  assert.equal(c.decision, 'NEED_INFO'); assert.match(c.facts.missing[0], /month/);
  assert.equal(calls.filter((x) => Array.isArray(x)).length, 0);
});

test('cloud regions are matched to the vendor list; an unknown one asks for the region', async () => {
  const r = await resolveComplaint('GCE us-central1 Sept', fakeIo({ vendor: 'gcp', plan: 'standard', period: '2026-09', regions: ['US-Central1'] }, 'x'));
  assert.equal(r.read.regions[0], 'us-central1');
  const u = await resolveComplaint('GCE mars-1', fakeIo({ vendor: 'gcp', plan: 'standard', period: '2026-09', regions: ['mars-1'] }, 'x'));
  assert.equal(u.decision, 'NEED_INFO');
});

test('number check: names with digits pass, invented amounts, percentages and dates fail', () => {
  const f = { credit_usd: 250, last_day_to_claim: '2026-07-15', services: [{ uptime_pct: 98.97, threshold_pct: 99.9 }], regions: ['us-central1'] };
  assert.equal(numberGuard('$250 by 2026-07-15 in us-central1, 98.97% vs 99.9%, https://x/check/a1b2', f).ok, true);
  assert.deepEqual(numberGuard('Uptime 99% and claim by 2026-07-16', f).unexpected, ['2026-07-16', '99']);
  assert.match(templateReply({ decision: 'NEED_INFO', missing: ['the month'] }), /the month/);
});

test('relative periods come from the date, not the model', () => {
  assert.equal(relativePeriod('down last month', 'month', '2026-12-01'), '2026-11');
  assert.equal(relativePeriod('rough last quarter', 'quarter', '2026-12-01'), '2026-Q3');
  assert.equal(relativePeriod('last quarter', 'quarter', '2026-02-10'), '2025-Q4');
  assert.equal(relativePeriod('last month', 'month', '2026-01-05'), '2025-12');
  assert.equal(relativePeriod('this month', 'month', '2026-12-01'), '2026-12');
  assert.equal(relativePeriod('in October 2026', 'month', '2026-12-01'), null);
});

test('a plan named in the message is used when the model leaves it out', async () => {
  const a = await resolveComplaint('We are on Jira Standard and Jira was down last month', fakeIo({ vendor: 'jira', plan: null, period: null }, 'No credit. Customer Support'));
  assert.equal(a.decision, 'NO_SLA');
  const b = await resolveComplaint('Jira Premium was down last month, $1,000 a month', fakeIo({ vendor: 'jira', plan: null, period: null, spend_usd: 1000 }, 'x'));
  assert.equal(b.decision, 'ENTITLED');
});
