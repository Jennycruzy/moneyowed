import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { tmpDir } from './tmpdir.js';

process.env.MONEYOWED_DATA = tmpDir('moneyowed-provider-routes-');
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
delete process.env.TELEGRAPH_PRIVATE_KEY;
const { writeStatus } = await import('../src/statusstore.js');
const ev = (o) => ({ impact: 'minor', scheduled: false, posts: [], services: [], regions: [], outage_windows: [], url: 'https://status.example/i', sha256: 'x', ...o });
writeStatus('aws', { name: 'AWS', source: 'aws', status_page: 'https://health.aws.amazon.com/health/status', checked_at: new Date().toISOString(), record_from: '2026-01-01T00:00:00.000Z', incidents: [
  ev({ id: 'syd-1', title: 'Increased API Error Rates', impact: 'disruption', start: '2026-03-12T02:14:00.000Z', end: '2026-03-12T05:40:00.000Z', published_at: '2026-03-12T02:14:00.000Z', services: ['Amazon EC2'], regions: ['ap-southeast-2'], outage_windows: [{ start: '2026-03-12T03:30:00.000Z', end: '2026-03-12T05:40:00.000Z', scope: 'Amazon EC2 (ap-southeast-2)', level: 'disruption' }] }),
] });
const { default: server } = await import('../src/server.js');
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const base = `http://127.0.0.1:${process.env.PORT}`;
after(() => server.close());

const question = 'Was AWS itself reporting an incident in ap-southeast-2 on 12 March 2026 at 04:00 UTC?';
const get = async (p) => { const r = await fetch(base + p); assert.equal(r.status, 200, p); return r.json(); };

test('the provider record answers on its own path and on the path the miner file names', async () => {
  for (const p of ['/miner/provider', '/provider-record']) {
    const a = await get(`${p}?question=${encodeURIComponent(question)}`);
    assert.equal(a.status, 'incident_published', p);
    assert.equal(a.incident_reported, true);
    assert.equal(a.is_up, false);
    assert.equal(a.provider, 'AWS');
    assert.equal(a.url, 'https://health.aws.amazon.com/health/status');
    for (const k of ['status_code', 'latency_ms', 'error']) assert.equal(a[k], null, k);
    assert.match(a.answer, /AWS published 1 incident for ap-southeast-2/);
  }
});

test('the provider record reads a POST body, separate fields and a replay cut-off', async () => {
  const post = await fetch(`${base}/miner/provider`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
  assert.equal(post.status, 200);
  assert.equal((await post.json()).status, 'incident_published');
  const parts = await get('/miner/provider?question=status&provider=AWS&region=Sydney&at=2026-03-12%2004:00%20UTC');
  assert.equal(parts.status, 'incident_published');
  assert.equal(parts.region, 'Sydney');
  const early = await get('/miner/provider?question=status&provider=AWS&region=Sydney&as_of=2026-03-12%2002:00%20UTC');
  assert.equal(early.status, 'no_incident_published', 'nothing had been published yet at the cut-off');
  assert.equal(early.is_up, null);
  const full = await get(`/miner/provider?detail=full&question=${encodeURIComponent(question)}`);
  assert.ok(full.incidents[0].first_published);
  assert.ok(full.record.note);
});

test('outage history answers on both paths', async () => {
  for (const p of ['/miner/outages', '/outage-history']) {
    const a = await get(`${p}?question=${encodeURIComponent('How long have AWS outages in Sydney lasted in the past?')}`);
    assert.equal(a.status, 'history', p);
    assert.equal(a.incidents_counted, 1);
    assert.equal(a.median_minutes, 206);
    assert.equal(a.p90_minutes, null);
    assert.equal(a.healthy, null);
    for (const k of ['status_code', 'latency_ms', 'content_type']) assert.equal(a[k], null, k);
    assert.match(a.answer, /historical frequency, not a forecast/);
  }
  const none = await get(`/miner/outages?question=${encodeURIComponent('How long do Optus outages last?')}`);
  assert.equal(none.status, 'provider_not_named');
  assert.equal(none.incidents_counted, 0);
});

test('a request that only gives an address gets the live check, in the live-check layout', async () => {
  // a private address is refused before any request leaves, so this needs no network
  const up = await get(`/miner/provider?question=${encodeURIComponent('Is http://127.0.0.1:9/ up?')}`);
  const same = await get(`/miner/uptime?question=${encodeURIComponent('Is http://127.0.0.1:9/ up?')}`);
  assert.equal(up.answer, same.answer, 'the same answer as the uptime route gives');
  assert.match(up.answer, /was not checked: the address is private or internal/);
  assert.equal(up.status, undefined, 'not a provider-record answer');
  for (const k of ['is_up', 'url', 'status_code', 'latency_ms', 'error']) assert.ok(k in up, `${k} is always in the reply`);
  assert.equal(up.is_up, null);
  const health = await get(`/miner/outages?question=${encodeURIComponent('Is http://127.0.0.1:9/health healthy?')}`);
  const sameHealth = await get(`/miner/api-health?question=${encodeURIComponent('Is http://127.0.0.1:9/health healthy?')}`);
  assert.equal(health.answer, sameHealth.answer);
  for (const k of ['healthy', 'url', 'status_code', 'latency_ms', 'content_type']) assert.ok(k in health, `${k} is always in the reply`);
  assert.equal(health.incidents_counted, undefined);
  // an address alone, the shape the network sends for a plain check
  const alone = await get(`/provider-record?url=${encodeURIComponent('http://127.0.0.1:9/')}`);
  assert.match(alone.answer, /was not checked/);
});

test('both miner files are served and name their own path and intent', async () => {
  const a = await (await fetch(`${base}/miner-provider.yaml`)).text();
  assert.match(a, /^slug: moneyowed-provider-record$/m);
  assert.match(a, /external_path: \/miner\/provider/);
  assert.match(a, /SERVER_UPTIME_MONITOR_GENERAL/);
  const b = await (await fetch(`${base}/miner-outages.yaml`)).text();
  assert.match(b, /^slug: moneyowed-outage-history$/m);
  assert.match(b, /external_path: \/miner\/outages/);
  assert.match(b, /API_HEALTH_CHECK_GENERAL/);
});

test('the earlier miner routes are untouched', async () => {
  for (const p of ['/miner.yaml', '/miner-links.yaml', '/miner-terms.yaml']) assert.equal((await fetch(base + p)).status, 200, p);
});
