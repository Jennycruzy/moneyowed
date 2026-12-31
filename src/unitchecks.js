// The public check log. Every ten minutes one question is put to each Part 2 miner through the address
// registered on Telegraph, and the HTTP status and the time taken are kept: one line per run, 30 days of them.
// The page /checks and /checks.json show the record as it stands, misses included.
import fs from 'node:fs';
import path from 'node:path';
import { MINERS } from './minerlist.js';

export const KEEP = 30 * 24 * 6; // 30 days of ten-minute runs

// One run: each miner's first example, asked one after another. A check counts as answered when the reply
// is HTTP 200 and its JSON carries an answer.
export async function runChecks(base, { fetcher = fetch, now = () => new Date(), miners = MINERS } = {}) {
  const at = now().toISOString().slice(0, 19) + 'Z', r = {};
  for (const m of miners) {
    const t0 = Date.now(); let status = 0, ok = 0;
    try {
      const res = await fetcher(`${base}/miner/${m.path}?question=${encodeURIComponent(m.examples[0][1])}`, { headers: { 'user-agent': 'moneyowed-unit-check' }, signal: AbortSignal.timeout(20000) });
      status = res.status; const body = await res.json().catch(() => null); ok = status === 200 && body && typeof (body.answer || body.summary) === 'string' && (body.answer || body.summary).length > 10 ? 1 : 0;
    } catch { status = 0; }
    r[m.id] = [status, Date.now() - t0, ok];
  }
  return { at, r };
}

export function appendRun(file, run, keep = KEEP) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []; lines.push(JSON.stringify(run));
  const tmp = `${file}.tmp`; fs.writeFileSync(tmp, `${lines.slice(-keep).join('\n')}\n`); fs.renameSync(tmp, file);
}

export function readRuns(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x?.at && x.r); } catch { return []; }
}

const mid = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2); };

// What the log shows: per miner the checks made, how many were answered, the usual and the slowest time,
// and every miss with its time and status. Nothing is left out or smoothed.
export function summary(runs, miners = MINERS) {
  const units = miners.map((m) => {
    const rows = runs.map((x) => [x.at, x.r[m.id]]).filter(([, v]) => v), good = rows.filter(([, v]) => v[2]), ms = good.map(([, v]) => v[1]);
    return { id: m.id, slug: m.slug, name: m.name, endpoint: `/miner/${m.path}`, checks: rows.length, answered: good.length, answered_pct: rows.length ? Math.round((good.length / rows.length) * 1e4) / 100 : null, median_ms: mid(ms), slowest_ms: ms.length ? Math.max(...ms) : null, misses: rows.filter(([, v]) => !v[2]).slice(-20).map(([at, v]) => ({ at, status: v[0] || 'no reply', ms: v[1] })) };
  });
  const checks = units.reduce((a, u) => a + u.checks, 0), answered = units.reduce((a, u) => a + u.answered, 0);
  return { from: runs[0]?.at || null, to: runs.at(-1)?.at || null, runs: runs.length, every_minutes: 10, checks, answered, answered_pct: checks ? Math.round((answered / checks) * 1e4) / 100 : null, runs_with_a_miss: runs.filter((x) => Object.values(x.r).some((v) => !v[2])).length, method: 'Every ten minutes each miner is asked its first example question through the address registered on Telegraph, from the host that serves it. A check counts as answered when the reply is HTTP 200 and its JSON carries an answer. The log keeps 30 days.', units };
}
