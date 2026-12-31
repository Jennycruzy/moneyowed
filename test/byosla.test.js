import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpDir } from './tmpdir.js';

const DATA = tmpDir('moneyowed-byo-');
process.env.MONEYOWED_DATA = DATA;
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
process.env.MONEYOWED_STAMP = 'off';
delete process.env.TELEGRAPH_PRIVATE_KEY;
const { readSla, byoCard, SlaReadError } = await import('../src/byosla.js');
const { writeIncidents } = await import('../src/store.js');
const { verifyProof } = await import('../src/proof.js');

const ORDER_FORM = `Service Levels. Alchemy will use commercially reasonable efforts to make the Services available with a Monthly Uptime Percentage of at least 99.9%.
Service Credits. If the Monthly Uptime Percentage is less than 99.9% but greater than or equal to 99.0%, Customer is eligible for a credit of 10% of the monthly fees. Less than 99.0% but greater than or equal to 95.0%: 25%. Less than 95.0%: 50%.
To receive a Service Credit, Customer must submit a request by email to support within thirty (30) days after the end of the calendar month in which the downtime occurred.
In no event will Service Credits exceed 50% of the monthly fees.`;
const TABLE = `Uptime commitment: 99.95% each month.
Monthly Uptime | Credit
99.0% - 99.95% | 10%
95.0% - 99.0% | 25%
< 95.0% | 100%
Credits must be requested via ticket within 15 days of the incident.`;

test('an order form in sentences: promise, three credit rows, claim window from the month end, and the cap', () => {
  const t = readSla(ORDER_FORM).terms;
  assert.equal(t.threshold_pct, 99.9);
  assert.deepEqual(t.tiers, [{ from_pct: 99, below_pct: 99.9, credit_pct: 10 }, { from_pct: 95, below_pct: 99, credit_pct: 25 }, { from_pct: 0, below_pct: 95, credit_pct: 50 }]);
  assert.equal(t.claim.days_after_period_end, 30); assert.equal(t.claim.channel, 'email to support');
  assert.equal(t.cap.pct_of_fee, 50);
  for (const q of [t.threshold_quote, t.tiers_quote, t.claim.quote, t.cap.quote]) assert.ok(ORDER_FORM.includes(q), q);
});

test('an order form as a table: bands, and a window counted from the incident', () => {
  const t = readSla(TABLE).terms;
  assert.equal(t.threshold_pct, 99.95);
  assert.deepEqual(t.tiers.map((x) => x.credit_pct), [10, 25, 100]);
  assert.equal(t.claim.days_after_incident, 15);
});

test('what cannot be read for certain is refused with what was read, never guessed', () => {
  assert.throws(() => readSla('We aim for high availability of 99.9% uptime. Credits: less than 99.9% but at least 99%: 10%.'), /No uptime promise/);
  const gap = 'Uptime commitment: at least 99.9% monthly. Less than 99.9% but greater than or equal to 99.0%: 10%. Less than 95.0%: 50%.';
  assert.throws(() => readSla(gap), (e) => e instanceof SlaReadError && /gap between 95% and 99%/.test(e.message) && e.read.tiers.length === 2);
  assert.throws(() => readSla('Uptime commitment: at least 99.9% monthly, with credits as agreed.'), /credit table/);
  assert.throws(() => byoCard({ provider: 'alchemy', chains: ['dogecoin'], text: ORDER_FORM, dataDir: DATA }), /not dogecoin/);
  assert.throws(() => byoCard({ provider: 'helius', chains: ['solana'], text: ORDER_FORM, dataDir: DATA }), /Choose a provider/);
});

// Alchemy's status page, archived as fetched: Base down 10 hours in November 2026, Ethereum untouched
const { Archive } = await import('../src/archive.js');
const { normalizeStatuspageIncident } = await import('../src/sources/statuspage.js');
const a = new Archive();
const raw = { incident: { id: 'b1', name: 'Base RPC errors', impact: 'major', started_at: '2026-11-07T00:00:00Z', created_at: '2026-11-07T00:00:00Z', resolved_at: '2026-11-07T10:00:00Z',
  components: [{ id: 'cb', name: 'Base', group_id: null }],
  incident_updates: [
    { status: 'investigating', created_at: '2026-11-07T00:00:00Z', affected_components: [{ code: 'cb', name: 'Base', old_status: 'operational', new_status: 'major_outage' }] },
    { status: 'resolved', created_at: '2026-11-07T10:00:00Z', affected_components: [{ code: 'cb', name: 'Base', old_status: 'major_outage', new_status: 'operational' }] },
  ] } };
const rec = a.save('alchemy', 'incident-b1.json', JSON.stringify(raw));
a.save('alchemy', 'components.json', JSON.stringify({ components: [{ id: 'cb', name: 'Base' }, { id: 'ce', name: 'Ethereum' }] }));
writeIncidents('alchemy', { source: 'statuspage', coverage_from: '2025-10-01T00:00:00.000Z', components: [{ id: 'cb', name: 'Base', group: false, group_id: null }, { id: 'ce', name: 'Ethereum', group: false, group_id: null }],
  incidents: [normalizeStatuspageIncident('alchemy', raw.incident, rec.sha256, 'status.alchemy.com')] });

const { default: server } = await import('../src/server.js');
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const base = `http://127.0.0.1:${process.env.PORT}`;
after(() => server.close());
const post = (body) => fetch(`${base}/api/contract-check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ evidence: 'none', ...body }) });

test('each chain is held to the pasted terms: Base owes 25%, Ethereum owes nothing, and the proof recomputes offline', async () => {
  const r = await (await post({ provider: 'alchemy', chains: ['base', 'ethereum'], period: '2026-11', spend: 5000, sla: ORDER_FORM })).json();
  // owed while the claim window is open; after its last day the same credit reads as a closed window
  assert.equal(r.code, Date.now() > Date.parse(`${r.last_day_later || r.last_day}T23:59:59Z`) ? 'WINDOW_CLOSED' : 'OWED');
  const b = r.services.find((s) => s.service === 'Alchemy Base'), e = r.services.find((s) => s.service === 'Alchemy Ethereum');
  assert.equal(b.covered_minutes, 600); assert.equal(b.credit_pct, 25); assert.equal(b.credit_usd, 1250);
  assert.equal(e.covered_minutes, 0); assert.equal(e.credit_pct, 0);
  assert.equal(r.deadline_rule, '30 days after the period ends');
  const proof = await (await fetch(`${base}/check/${r.id}/proof.json`)).json();
  assert.ok(proof.sla_texts[0].text.includes('Monthly Uptime Percentage of at least 99.9%'));
  const v = await verifyProof(proof);
  assert.ok(v.ok, JSON.stringify(v.checks.filter((c) => !c.ok)));
  const page = await (await fetch(`${base}/check/${r.id}`)).text();
  assert.match(page, /your own order form/);
});

test('a contract that cannot be read is a 400 with what was read; the form shows it', async () => {
  const r = await post({ provider: 'alchemy', chains: 'base', period: '2026-10', sla: 'Uptime commitment: at least 99.9% monthly. Less than 99.9% but greater than or equal to 99.0%: 10%.' });
  assert.equal(r.status, 400);
  const j = await r.json(); assert.equal(j.code, 'SLA_NOT_READ'); assert.match(j.error, /below 99%/);
  const f = await fetch(`${base}/contract`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ provider: 'alchemy', chains: 'base', period: '2026-10', sla: 'nothing useful here at all, really nothing' }).toString() });
  assert.equal(f.status, 400); assert.match(await f.text(), /Not read/);
  assert.equal((await fetch(`${base}/contract`)).status, 200);
});
