import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpDir } from './tmpdir.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = tmpDir('mo-probe-');
process.env.MONEYOWED_DATA = tmp;
fs.mkdirSync(path.join(tmp, 'incidents'), { recursive: true });
fs.cpSync(path.join(here, '..', 'data', 'sla'), path.join(tmp, 'sla'), { recursive: true });

const { isPrivateAddress, targetFrom, vendorFor, answerUptime, answerApiHealth, liveOpenIncidents } = await import('../src/probe.js');

test('private and internal addresses are recognised', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1'])
    assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ['8.8.8.8', '140.82.112.3', '2606:4700::1111', '172.32.0.1'])
    assert.equal(isPrivateAddress(ip), false, ip);
});

test('the address is read from a url field or from free text', () => {
  assert.equal(targetFrom({ url: 'https://api.github.com/zen' }).url, 'https://api.github.com/zen');
  assert.equal(targetFrom({ question: 'Is https://example.com/health up right now?' }).url, 'https://example.com/health');
  assert.equal(targetFrom({ question: 'is api.stripe.com up?' }).url, 'https://api.stripe.com');
  assert.equal(targetFrom({ question: 'is my server up?' }).url, null);
});

test('vendor is found from the host', () => {
  assert.equal(vendorFor('https://api.github.com'), 'github');
  assert.equal(vendorFor('https://foo.atlassian.net/x'), 'jira');
  assert.equal(vendorFor('https://example.com'), null);
});

test('private addresses are refused before any connection, with no status guessed', async () => {
  for (const url of ['http://127.0.0.1:8080/', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/', 'http://localhost/', 'http://10.0.0.5/health']) {
    for (const fn of [answerUptime, answerApiHealth]) {
      const a = await fn({ url });
      assert.equal(a.status, 'not_checked', `${fn.name} ${url}`);
      assert.equal(a.is_up, null); assert.equal(a.status_code, null);
      assert.match(a.summary, /NOT CHECKED/);
    }
  }
});

test('no address: not checked, nothing guessed', async () => {
  const a = await answerUptime({ question: 'is my server up?' });
  assert.equal(a.status, 'not_checked'); assert.equal(a.is_up, null);
});

test('live status page: unresolved incidents are read, scheduled ones dropped, failures fall back', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ incidents: [
    { name: 'Degraded Jira search', status: 'investigating', started_at: '2026-11-25T10:00:00Z', impact: 'minor', shortlink: 'https://stspg.io/x' },
    { name: 'Planned work', status: 'scheduled' },
  ] }) });
  const live = await liveOpenIncidents('jira', { fetchImpl: fake });
  assert.deepEqual(live.map((i) => i.name), ['Degraded Jira search']);
  const failing = async () => { throw new Error('offline'); };
  assert.equal(await liveOpenIncidents('confluence', { fetchImpl: failing }), null);
  assert.equal(await liveOpenIncidents('aws', { fetchImpl: fake }), null);
});

test('uptime view: verdict first, sla block agrees with every field, history below target is a breach', async () => {
  const { uptimeView } = await import('../src/probe.js');
  const base = { status: 'checked', url: 'https://api.github.com', service: 'GitHub', is_up: true, status_code: 200, latency_ms: 40, check: { result: 'up', reasons: [] }, vendor_status: { open_incidents: [] } };
  const met = uptimeView({ ...base, uptime_pct: 99.95, sla_target_pct: 99.9 });
  assert.deepEqual(Object.keys(met), ['url', 'is_up', 'status_code', 'latency_ms', 'error', 'summary', 'sla', 'service', 'period', 'uptime_pct', 'sla_target_pct', 'compliant', 'data_source']);
  assert.equal(met.compliant, true); assert.equal(met.sla.breached, false); assert.match(met.summary, /is UP: HTTP 200/);
  const low = uptimeView({ ...base, uptime_pct: 99.5, sla_target_pct: 99.9 });
  assert.equal(low.compliant, false); assert.equal(low.sla.breached, true); assert.match(low.summary, /is UP:/);
  const down = uptimeView({ ...base, service: 'x.com', is_up: false, status_code: 503, check: { result: 'down', reasons: ['HTTP 503'] }, vendor_status: undefined });
  // one live probe: no uptime percentage, no SLA target, no compliance verdict is invented
  assert.equal(down.uptime_pct, null); assert.equal(down.sla_target_pct, null); assert.equal(down.compliant, null);
  assert.equal(down.period, 'instant (single live check)'); assert.match(down.summary, /DOWN/); assert.equal(down.sla, undefined);
  const inc = uptimeView({ ...base, vendor_status: { open_incidents: [{ name: 'x' }] } });
  assert.match(inc.summary, /UP, DEGRADED/); assert.equal(inc.uptime_pct, null);
  const live = uptimeView(base);
  assert.equal(live.uptime_pct, null); assert.equal(live.sla_target_pct, null); assert.match(live.note, /one live check/);
  const nc = uptimeView({ status: 'not_checked', url: null, service: 'is my server up?', summary: 'is my server up?: UPTIME NOT CHECKED.', check: { reasons: ['no address was given to check'] } });
  assert.equal(nc.is_up, null); assert.equal(nc.uptime_pct, null); assert.equal(nc.compliant, null); assert.equal(nc.sla.breached, null);
});

test('api health default view drops only repeated fields', async () => {
  const { apiHealthView } = await import('../src/probe.js');
  const full = { summary: 's', check: { result: 'healthy', reasons: [], summary: 'HEALTHY' }, url: 'https://a.example', healthy: true, latency_ms: 10, ttfb_ms: 10,
    json: { valid: true, type: 'object', keys: ['a'] }, final_url: 'https://a.example', redirects: 0, status: 'checked' };
  const v = apiHealthView(full);
  assert.deepEqual(Object.keys(v), ['summary', 'check', 'url', 'healthy', 'latency_ms', 'json', 'status']);
  assert.deepEqual(v.check, { result: 'healthy', reasons: [] });
  assert.deepEqual(v.json, { valid: true, type: 'object' });
  assert.equal(full.check.summary, 'HEALTHY');   // the full answer is not changed
  const moved = apiHealthView({ ...full, ttfb_ms: 4, final_url: 'https://b.example', redirects: 1 });
  assert.equal(moved.ttfb_ms, 4); assert.equal(moved.final_url, 'https://b.example'); assert.equal(moved.redirects, 1);
});

test('miner answers: the verdict, one plain sentence and the measured facts as fields that agree with it', async () => {
  const { uptimeAnswer, apiHealthAnswer } = await import('../src/probe.js');
  const base = { status: 'checked', url: 'https://example.net', service: 'example.net', is_up: true, status_code: 200, latency_ms: 71, check: { result: 'up', reasons: [] } };
  const up = uptimeAnswer(base);
  assert.deepEqual([up.verdict, up.url, up.is_up, up.status_code, up.latency_ms, up.error], ['up', 'https://example.net', true, 200, 71, null]);
  assert.match(up.scope, /not an uptime percentage over time/);
  assert.equal(up.answer, 'Yes, https://example.net is up right now. It answered HTTP 200 in 71 ms to a live request from one location.');
  const down = uptimeAnswer({ ...base, is_up: false, status_code: null, latency_ms: null, check: { result: 'down', reasons: ['DNS lookup failed'] } });
  assert.match(down.answer, /^No, https:\/\/example.net is down right now: DNS lookup failed\./);
  assert.deepEqual([down.verdict, down.is_up, down.error], ['down', false, 'DNS lookup failed']);
  const hist = uptimeAnswer({ ...base, service: 'GitHub', uptime_pct: 99.5, sla_target_pct: 99.9, vendor_status: { open_incidents: [{ name: 'Actions delays' }] } });
  assert.match(hist.answer, /GitHub's status page shows 1 open incident: Actions delays\./);
  assert.match(hist.answer, /99\.5% uptime over the last 30 days, below the 99\.9% target in its SLA\./);
  assert.doesNotMatch(hist.answer, /not an uptime percentage/);
  const nc = uptimeAnswer({ status: 'not_checked', url: null, check: { reasons: ['no address was given to check'] } });
  assert.match(nc.answer, /was not checked: no address was given to check\. Nothing was measured/);
  const h = apiHealthAnswer({ status: 'checked', url: 'https://api.ipify.org?format=json', status_code: 200, latency_ms: 62, content_type: 'application/json', json: { valid: true }, check: { result: 'healthy', reasons: [] } });
  assert.deepEqual([h.url, h.status_code, h.latency_ms, h.content_type], ['https://api.ipify.org?format=json', 200, 62, 'application/json']);
  assert.equal(h.answer, 'https://api.ipify.org?format=json is healthy: it answered HTTP 200 in 62 ms with application/json, and the body is valid JSON. No problems found. This is one live request from one location at the time of the check, not a measure of uptime over time.');
  const shape = apiHealthAnswer({ status: 'checked', url: 'https://j.example/posts/1', status_code: 200, latency_ms: 17, content_type: 'application/json', json: { valid: true, type: 'object', keys: ['userId', 'id', 'title', 'body'] }, check: { result: 'healthy', reasons: [] } });
  assert.match(shape.answer, /the body is valid JSON: an object with 4 top-level fields \(userId, id, title, body\)\. No problems found\./);
  const long = apiHealthAnswer({ status: 'checked', url: 'https://big.example', status_code: 200, latency_ms: 30, content_type: 'application/json', json: { valid: null, truncated: true, bytes: 1165125 }, check: { result: 'healthy', reasons: [] } });
  assert.match(long.answer, /is healthy: it answered HTTP 200 in 30 ms with application\/json; the body is 1138 KB, longer than the 64 KB read, so its JSON was not checked\. No problems found\./);
  const bad = apiHealthAnswer({ status: 'checked', url: 'https://x.example', status_code: 503, latency_ms: 90, content_type: 'text/html', check: { result: 'unhealthy', reasons: ['server error HTTP 503'] } });
  assert.match(bad.answer, /is unhealthy: it answered HTTP 503 in 90 ms with text\/html\. Problems: server error HTTP 503\./);
  const dead = apiHealthAnswer({ status: 'checked', url: 'https://gone.example', status_code: null, latency_ms: null, check: { result: 'unhealthy', reasons: ['DNS lookup failed'] } });
  assert.equal(dead.answer, 'https://gone.example is unhealthy: it did not answer (DNS lookup failed). This is one live request from one location at the time of the check, not a measure of uptime over time.');
});

test('a latency limit and a place in the question are both answered', async () => {
  const { askedLimits } = await import('../src/probe.js'), a = { is_up: true, latency_ms: 142 }, q = (question) => askedLimits({ question }, a);
  assert.match(q('Is https://www.google.com up from our New York edge region, with latency below 500ms?'), /142 ms is within the 500 ms limit.*does not run from New York/); assert.match(q('Is a.com up, under 100 ms?'), /142 ms is over the 100 ms limit/); assert.match(q('response time from your monitoring locations in North America?'), /does not run from North America/);
  assert.equal(q('Is https://a.com up right now?'), ''); assert.equal(askedLimits({ question: 'up within 500 ms?' }, { is_up: null }), '');
});

test('a site asked about "right now" with no figures gets one live reading, said as what it is', async () => {
  const { asksSiteNow, siteReading, uptimeAnswer } = await import('../src/probe.js');
  assert.equal(asksSiteNow({ service: 'https://downproof.vercel.app', question: 'For an SLA compliance record dated 31 December 2026, assess whether https://downproof.vercel.app is currently meeting a basic availability commitment.' }), true);
  assert.equal(asksSiteNow({ question: 'Is https://shop.example.org up right now, as our SLA requires?' }), true);
  assert.equal(asksSiteNow({ question: 'Is https://api.example.com responding at present?' }), true);
  // figures in the question, no address, or no "now": the terms are worked out as before
  assert.equal(asksSiteNow({ question: 'SLA 99.9% for https://shop.example.org, down 50 minutes this month. Is it currently compliant on availability?' }), false);
  assert.equal(asksSiteNow({ question: 'Is GitHub currently meeting its availability commitment?' }), false);
  assert.equal(asksSiteNow({ question: 'Did https://shop.example.org meet its uptime target in November?' }), false);
  const up = { status: 'up', url: 'https://shop.example.org', is_up: true, status_code: 200, latency_ms: 210, checked_at: '2026-12-31T13:49:35.427Z', check: { reasons: [] } }, a = siteReading(up, uptimeAnswer(up), { period: '31 December 2026' });
  assert.equal(a.compliant, true); assert.match(a.answer, /^MEETING IT RIGHT NOW, ON ONE LIVE READING: https:\/\/shop\.example\.org answered HTTP 200 in 210 ms at 2026-12-31 13:49 UTC, asked from one location\. That is the evidence for this moment only\. A verdict for the whole of 31 December 2026 needs/);
  const down = { status: 'down', url: 'https://gone.example.org', is_up: false, status_code: null, latency_ms: null, checked_at: '2026-12-31T13:49:35.427Z', check: { reasons: ['the host name does not resolve'] } }, b = siteReading(down, uptimeAnswer(down), {});
  assert.equal(b.compliant, false); assert.match(b.answer, /^NOT MEETING IT RIGHT NOW: https:\/\/gone\.example\.org is down at 2026-12-31 13:49 UTC: the host name does not resolve\./); assert.equal((b.answer.match(/does not resolve/g) || []).length, 1);
});
