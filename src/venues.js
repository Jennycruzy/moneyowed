// Venues with no public incident history of their own (Strike Finance's API): MONEY OWED measures them itself.
// Once a minute the venue's public URL is probed from our server and the result is kept, one line per probe.
// The SLA miner answers these venues from those probes alone: every minute counted is a minute we checked.
import fs from 'node:fs';
import path from 'node:path';
import { probe as httpProbe } from './probe.js';
import { CheckError } from './engine.js';

export const VENUES = [
  {
    id: 'strike', name: 'Strike Finance API',
    url: 'https://api.strikefinance.org/v2/l3/snapshot?symbol=BTC-USD',
    words: /\bstrike\s*finance\b|\bstrikefinance\b|^\s*strike(\s+api)?\s*$|\bstrike\s+(order[- ]?book|api|perps?|exchange|venue)\b/i,
    // Strike publishes no SLA. The verdict is against this reference target, and every answer says so.
    reference_target_pct: 99.9,
  },
];

const PROBE_TIMEOUT_MS = 8000;
const dir = () => path.resolve(process.env.MONEYOWED_DATA || 'data', 'probes');
const file = (id) => path.join(dir(), `${id}.jsonl`);

export function venueFor(text) {
  const t = String(text || '');
  return VENUES.find((v) => v.words.test(t) || t.includes(new URL(v.url).host)) || null;
}

// One probe: up only when the address answers HTTP 200 with a JSON body within the timeout.
export function judge(r) {
  if (!r || r.status == null) return { up: false, reason: r?.error ? `no answer: ${String(r.error).slice(0, 80)}` : 'no answer' };
  if (r.status !== 200) return { up: false, reason: `HTTP ${r.status}` };
  try { JSON.parse(r.body); } catch { return { up: false, reason: r.truncated ? 'body too large to read' : 'body is not valid JSON' }; }
  return { up: true, reason: 'HTTP 200, valid JSON' };
}

export async function probeVenue(v, { probe = httpProbe, now = () => new Date() } = {}) {
  const t = now();
  let r;
  try { r = await probe(v.url, { timeout: PROBE_TIMEOUT_MS }); } catch (e) { r = { status: null, error: e.message }; }
  const j = judge(r);
  const row = { t: t.toISOString(), up: j.up, code: r?.status ?? null, ms: r?.total_ms ?? null, reason: j.reason };
  fs.mkdirSync(dir(), { recursive: true });
  fs.appendFileSync(file(v.id), JSON.stringify(row) + '\n');
  return row;
}

export function readProbes(id, start, end) {
  let text;
  try { text = fs.readFileSync(file(id), 'utf8'); } catch { return []; }
  const out = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    let r; try { r = JSON.parse(line); } catch { continue; }
    const t = new Date(r.t);
    if (t >= start && t < end) out.push({ ...r, t });
  }
  return out.sort((a, b) => a.t - b.t);
}

// Start the minute loop (web process). Returns a stop function.
export function startVenueProbes({ everyMs = 60000, log = console } = {}) {
  const run = () => Promise.all(VENUES.map((v) => probeVenue(v).catch((e) => log.error('venue probe', v.id, e.message))));
  run();
  const h = setInterval(run, everyMs);
  h.unref?.();
  return () => clearInterval(h);
}

const iso = (d) => (d ? new Date(d).toISOString() : null);
const r1 = (x) => Math.round(x * 10) / 10;
const hm = (d) => iso(d).slice(0, 16).replace('T', ' ');

// The SLA answer for a venue over a period, from our own probes. Each probe stands for one minute.
export function answerVenue(v, p, { now = new Date(), method } = {}) {
  const end = p.end > now ? now : p.end;
  const rows = readProbes(v.id, p.start, end);
  if (!rows.length) throw new CheckError('NO_HISTORY', `no probes of ${v.name} in ${p.label} yet: MONEY OWED probes ${v.url} once a minute, and the first probe is not inside this period`);
  const target = v.reference_target_pct;
  const windowMinutes = (end - p.start) / 60000;
  const down = rows.filter((r) => !r.up);
  const probes = rows.length;
  const uptime = Math.round(10000 * (100 * (probes - down.length) / probes)) / 10000;
  const allowed = r1(((100 - target) / 100) * probes);
  const compliant = uptime >= target;
  const first = rows[0].t, last = rows[rows.length - 1].t;
  const partial = (first - p.start) / 60000 > 2;
  const coverage = Math.min(100, r1((100 * probes) / windowMinutes));
  const lat = rows.filter((r) => r.up && r.ms != null).map((r) => r.ms).sort((a, b) => a - b);
  const p95 = lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * 0.95))] : null;
  const lastDown = down.length ? down[down.length - 1] : null;
  const span = partial ? `${p.label}, measured from ${hm(first)} UTC when our probes of it began` : p.label;
  const sentence = `${v.name} (${v.url}): ${uptime}% uptime over ${span}, from ${probes} one-minute probes by MONEY OWED (${coverage}% of the minutes in the window), against a 99.9% reference target, so ${compliant ? 'met' : 'missed'}. Strike publishes no SLA, so the target is a reference, not a contract. ${down.length} probe${down.length === 1 ? '' : 's'} failed${lastDown ? `; last failure ${hm(lastDown.t)} UTC (${lastDown.reason})` : ''}.${p95 != null ? ` Latency p95 ${p95} ms.` : ''} Latest probe ${hm(last)} UTC: ${rows[rows.length - 1].up ? 'up' : `down (${rows[rows.length - 1].reason})`}.`;
  return {
    service: v.name, vendor: v.id, plan: null, covered_service: v.url, regions: [],
    period: p.label, period_start: iso(partial ? first : p.start), period_end: iso(end),
    uptime_pct: uptime, sla_target_pct: target, compliant,
    downtime_minutes: down.length, allowed_downtime_minutes: allowed, period_minutes: r1(windowMinutes),
    probes, probe_coverage_pct: coverage, measured_from: iso(first), latest_probe: { at: iso(last), up: rows[rows.length - 1].up, reason: rows[rows.length - 1].reason },
    ...(lastDown ? { last_failure: { at: iso(lastDown.t), reason: lastDown.reason } } : {}),
    latency_p95_ms: p95,
    credit_pct: null, claim_deadline: null, deadline_rule: null,
    answer: sentence,
    incidents_counted: down.length,
    incidents: down.slice(-25).map((r) => ({ name: `probe failed: ${r.reason}`, start: iso(r.t), end: iso(new Date(+r.t + 60000)), minutes: 1, counted: true, reason: r.reason, url: null })),
    incidents_not_listed: Math.max(0, down.length - 25),
    scope: 'Measured by MONEY OWED: a minute counts as down when the probe got no answer within 8 s, a status other than HTTP 200, or a body that is not valid JSON. Minutes we did not probe are left out, never counted as up.',
    target_note: 'Strike publishes no SLA; 99.9% is a reference target, not a contract.',
    sources: { probed_url: v.url, probe_log: '/miner/probes/strike' },
    data_source: `MONEY OWED's own one-minute probes of ${v.url}`,
    method_text: 'share of one-minute probes that got HTTP 200 with valid JSON, compared with a 99.9% reference target',
    notes: partial ? [`Probes began ${hm(first)} UTC, after the start of ${p.label}; the answer covers the probed part only.`] : [],
    method, computed_at: iso(now),
  };
}
