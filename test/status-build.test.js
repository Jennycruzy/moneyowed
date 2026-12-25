import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpDir } from './tmpdir.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = tmpDir('moneyowed-status-build-');

// One archived file with a chosen read time, written the way the archive writes them.
function archived(vendor, name, body, fetchedAt) {
  const buf = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const rel = path.join(vendor, fetchedAt.slice(0, 10), `${name}.${sha256.slice(0, 12)}`);
  fs.mkdirSync(path.dirname(path.join(data, 'archive', rel)), { recursive: true });
  fs.writeFileSync(path.join(data, 'archive', rel), buf);
  fs.appendFileSync(path.join(data, 'archive', 'index.jsonl'), JSON.stringify({ vendor, name, sha256, fetched_at: fetchedAt, bytes: buf.length, path: rel }) + '\n');
}
const incident = (id, name, created, resolved) => ({ incident: { id, name, impact: 'minor', created_at: created, started_at: created, resolved_at: resolved, shortlink: `https://stspg.io/${id}`,
  incident_updates: [...(resolved ? [{ status: 'resolved', created_at: resolved, display_at: resolved, body: 'Resolved.' }] : []), { status: 'investigating', created_at: created, display_at: created, body: 'Investigating.' }] } });
const page = (months) => ({ months: months.map(([name, year, codes]) => ({ name, year, incidents: codes.map((code) => ({ code })) })) });

const T0 = '2026-11-30T13:17:00.000Z', T1 = '2026-12-01T13:17:00.000Z', T2 = '2026-12-01T14:17:00.000Z', T3 = '2026-12-20T11:37:00.000Z';
// a month ago the newest page listed other months, and listed an incident (codeX) the provider has since taken down
archived('mapbox', 'history-page-1.json', page([['November', 2026, ['codeC', 'codeX']], ['October', 2026, ['codeD']], ['September', 2026, []]]), T0);
// first read: December lists A and B, November lists C; October lists D, which was never fetched
archived('mapbox', 'history-page-1.json', page([['December', 2026, ['codeA', 'codeB', 'codeE']], ['November', 2026, ['codeC']], ['October', 2026, ['codeD']]]), T1);
archived('mapbox', 'history-page-2.json', page([['August', 2026, []], ['July', 2026, []]]), T1);
archived('mapbox', 'incident-codeA.json', incident('idA', 'Status page maintenance', '2026-12-01T12:23:00.000Z', null), T1);
archived('mapbox', 'incident-codeB.json', incident('idB', 'Tile errors', '2026-12-01T09:00:00.000Z', '2026-12-01T10:30:00.000Z'), T1);
archived('mapbox', 'incident-codeC.json', incident('idC', 'Search delays', '2026-11-12T09:00:00.000Z', '2026-11-12T09:40:00.000Z'), T1);
archived('mapbox', 'incident-codeE.json', incident('idE', 'Upload failures', '2026-12-01T13:00:00.000Z', null), T1);
// an hour later the page no longer lists A
archived('mapbox', 'history-page-1.json', page([['December', 2026, ['codeB', 'codeE']], ['November', 2026, ['codeC']], ['October', 2026, ['codeD']]]), T2);
// weeks later the page still lists E as open
archived('mapbox', 'unresolved.json', { incidents: [{ id: 'idE', name: 'Upload failures' }] }, T3);

// a second provider: the hourly read only walks the newest page, so August and September were last listed in October
archived('mailgun', 'history-page-1.json', page([['October', 2026, ['m1']], ['September', 2026, ['m2']], ['August', 2026, ['m3']]]), '2026-10-15T10:17:00.000Z');
archived('mailgun', 'history-page-1.json', page([['December', 2026, []], ['November', 2026, ['m4']], ['October', 2026, ['m1']]]), T3);
for (const [code, day] of [['m1', '2026-10-03'], ['m2', '2026-09-03'], ['m3', '2026-08-03'], ['m4', '2026-11-03']]) archived('mailgun', `incident-${code}.json`, incident(`id-${code}`, 'Delays', `${day}T09:00:00.000Z`, `${day}T09:30:00.000Z`), T3);

execFileSync(process.execPath, ['scripts/status-build.js', 'mapbox', 'mailgun'], { cwd: ROOT, env: { ...process.env, MONEYOWED_DATA: data }, stdio: 'pipe' });
const rec = JSON.parse(fs.readFileSync(path.join(data, 'status', 'mapbox.json'), 'utf8'));
const by = Object.fromEntries(rec.incidents.map((e) => [e.id, e]));

test('the record starts at the oldest month that is held in full, counted back from the newest with no gap', () => {
  // November's newest list (read in December) no longer has codeX, so November is complete without it
  assert.equal(rec.record_from, '2026-11-01T00:00:00.000Z', 'October lists an incident that is not held, so the record does not claim October');
  assert.equal(rec.checked_at, T3);
  assert.equal(rec.incidents.length, 4);
});

test('an incident the page stopped listing is marked from the first read that no longer lists it', () => {
  assert.equal(by.idA.end, null, 'no end is made up');
  assert.equal(by.idA.read_at, T1);
  assert.equal(by.idA.gone_by, T2);
});

test('an incident a later read still lists as open is known open as of that read', () => {
  assert.equal(by.idE.end, null);
  assert.equal(by.idE.read_at, T3);
  assert.equal(by.idE.gone_by, undefined);
});

test('a closed incident keeps the provider\'s times', () => {
  assert.equal(by.idB.start, '2026-12-01T09:00:00.000Z');
  assert.equal(by.idB.end, '2026-12-01T10:30:00.000Z');
  assert.equal(by.idB.gone_by, undefined);
});

test('a month last listed by an older copy of the history page still counts as walked', () => {
  const m = JSON.parse(fs.readFileSync(path.join(data, 'status', 'mailgun.json'), 'utf8'));
  assert.equal(m.record_from, '2026-08-01T00:00:00.000Z');
  assert.equal(m.incidents.length, 4);
});
