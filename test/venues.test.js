import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpDir } from './tmpdir.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = tmpDir('mo-venues-');
process.env.MONEYOWED_DATA = tmp;
fs.mkdirSync(path.join(tmp, 'incidents'), { recursive: true });
fs.cpSync(path.join(here, '..', 'data', 'sla'), path.join(tmp, 'sla'), { recursive: true });

const { venueFor, judge, probeVenue, readProbes, VENUES } = await import('../src/venues.js');
const { answerSla, abstainSla, shortView } = await import('../src/miner.js');
const strike = VENUES.find((v) => v.id === 'strike');
const NOW = new Date('2026-12-03T15:00:00Z');
const MIN = 60000;

// Today's real Strike answer shape (3 Dec 2026), trimmed.
const OK_BODY = '{"type":"l3_snapshot","symbol":"BTC-USD","last_sequence":1705352563,"bids":[],"asks":[]}';

function writeProbes(rows) {
  fs.mkdirSync(path.join(tmp, 'probes'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'probes', 'strike.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}
// n one-minute probes ending at NOW; `downAt` lists minutes-before-NOW that failed.
function minutes(n, downAt = []) {
  const out = [];
  for (let i = n; i >= 1; i--) {
    const down = downAt.includes(i);
    out.push({ t: new Date(+NOW - i * MIN).toISOString(), up: !down, code: down ? 503 : 200, ms: 100 + (i % 7), reason: down ? 'HTTP 503' : 'HTTP 200, valid JSON' });
  }
  return out;
}

test('venue words: Strike is recognised, other services are not', () => {
  for (const t of ['strike finance api', 'Strike Finance', 'strike', 'strike api', 'Strike order book', 'https://api.strikefinance.org/v2/l3/snapshot?symbol=BTC-USD']) assert.equal(venueFor(t)?.id, 'strike', t);
  for (const t of ['github', 'bitbucket premium', 'aws ec2 us-east-1', 'lucky strike', 'strike price oracle']) assert.equal(venueFor(t), null, t);
});

test('a probe is up only for HTTP 200 with valid JSON', () => {
  assert.equal(judge({ status: 200, body: OK_BODY }).up, true);
  assert.deepEqual(judge({ status: 502, body: 'Bad gateway' }), { up: false, reason: 'HTTP 502' });
  assert.equal(judge({ status: 200, body: '<html>maintenance</html>' }).reason, 'body is not valid JSON');
  assert.match(judge({ error: 'no response within 8 s', timeout: true }).reason, /^no answer: no response within 8 s/);
});

test('probeVenue appends one line per probe, and a thrown probe counts as down', async () => {
  writeProbes([]);
  await probeVenue(strike, { probe: async () => ({ status: 200, body: OK_BODY, total_ms: 137 }), now: () => new Date(+NOW - 2 * MIN) });
  await probeVenue(strike, { probe: async () => { throw new Error('ECONNRESET'); }, now: () => new Date(+NOW - MIN) });
  const rows = readProbes('strike', new Date(+NOW - 3 * MIN), NOW);
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].up, rows[0].code, rows[0].ms], [true, 200, 137]);
  assert.equal(rows[1].up, false); assert.match(rows[1].reason, /ECONNRESET/);
});

test('last 24 hours, fully probed, 2 failures: 99.8611% against the 99.9% reference, missed', () => {
  writeProbes(minutes(1440, [30, 700]));
  const a = answerSla({ service: 'strike finance api', period: 'last 24 hours' }, { now: NOW });
  assert.equal(a.service, 'Strike Finance API');
  assert.equal(a.probes, 1440); assert.equal(a.downtime_minutes, 2);
  assert.equal(a.uptime_pct, 99.8611); assert.equal(a.sla_target_pct, 99.9); assert.equal(a.compliant, false);
  assert.equal(a.allowed_downtime_minutes, 1.4);
  assert.equal(a.last_failure.at, new Date(+NOW - 30 * MIN).toISOString());
  assert.match(a.answer, /Strike publishes no SLA, so the target is a reference, not a contract/);
  assert.doesNotMatch(a.answer, /measured from/);
  const s = shortView(a);
  assert.equal(s.status, 'assessed'); assert.equal(s.sla.breached, true);
  assert.match(s.data_source, /own one-minute probes/);
  assert.equal(s.probes, 1440);
  assert.equal(s.summary, 'Strike Finance API over last 24 hours: SLA BREACHED: 99.8611% uptime against a 99.9% reference target (no published SLA), from 1440 one-minute probes.'); assert.match(s.target_note, /reference target/);
});

test('one failure in a day stays inside 99.9%: met', () => {
  writeProbes(minutes(1440, [5]));
  const a = answerSla({ service: 'strike', period: 'last 24 hours' }, { now: NOW });
  assert.equal(a.compliant, true); assert.equal(a.uptime_pct, 99.9306);
});

test('probes that began inside the window: the answer says "measured from" and covers that part only', () => {
  writeProbes(minutes(90));
  const a = answerSla({ service: 'strike finance api', period: 'last 24 hours' }, { now: NOW });
  assert.equal(a.probes, 90); assert.equal(a.uptime_pct, 100);
  assert.equal(a.period_start, new Date(+NOW - 90 * MIN).toISOString());
  assert.match(a.answer, /measured from 2026-12-03 13:30 UTC when our probes of it began/);
  assert.equal(a.notes.length, 1);
  assert.equal(shortView(a).summary, 'Strike Finance API over last 24 hours: SLA MET: 100% uptime against a 99.9% reference target (no published SLA), from 90 one-minute probes since 2026-12-03 13:30 UTC.');
  assert.ok(a.probe_coverage_pct < 7);
});

test('minutes we did not probe are left out, not counted as up', () => {
  writeProbes(minutes(1440, [10]).filter((_, i) => i % 2 === 0));
  const a = answerSla({ service: 'strike finance api', period: 'last 24 hours' }, { now: NOW });
  assert.equal(a.probes, 720); assert.equal(a.probe_coverage_pct, 50);
});

test('no probes in the period: not assessed, nothing invented', () => {
  writeProbes(minutes(10));
  const q = { service: 'strike finance api', period: '2026-10' };
  assert.throws(() => answerSla(q, { now: NOW }), (e) => e.code === 'NO_HISTORY' && /no probes of Strike Finance API/.test(e.message));
  let err; try { answerSla(q, { now: NOW }); } catch (e) { err = e; }
  const s = shortView(abstainSla(q, err, { now: NOW }));
  assert.equal(s.status, 'not_assessed'); assert.equal(s.uptime_pct, null);
});

test('vendors with incident history still go to their incident history, not to probes', () => {
  writeProbes(minutes(10));
  assert.throws(() => answerSla({ service: 'github', period: 'last 30 days' }, { now: NOW }), /no collected history for github/);
});
