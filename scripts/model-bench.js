// Re-run the SLA decision test on any model with an OpenAI-compatible chat API, and score it against the hand count.
// 40 questions (120 service-periods), the same incident records, rule cards and counting rules every model got.
//
//   NVIDIA:     MODEL_API_KEY=nvapi-... node scripts/model-bench.js --model nvidia/nemotron-3-ultra-550b-a55b --base https://integrate.api.nvidia.com/v1
//   OpenRouter: MODEL_API_KEY=sk-or-... node scripts/model-bench.js --model tencent/hy4-flash
//   Score only: node scripts/model-bench.js --score evidence/bench/answers/<file>.jsonl
//
// Answers are saved as they come (one line per question), so a stopped run picks up where it left off.
// A question with no readable answer counts as wrong on all three marks, as in the published runs.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const DIR = 'evidence/bench';
const RULES = fs.readFileSync(path.join(DIR, 'rules.txt'), 'utf8').trim();
const Q = fs.readFileSync(path.join(DIR, 'questions.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

export function parse(content) {
  if (!content) return null;
  const s = content.replace(/<think>[\s\S]*?<\/think>/g, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

// verdict right, credit tier right, minutes within 5 (under 100) or 5%
export function marks(t, a) {
  if (!a) return [0, 0, 0];
  const mins = Number(a.covered_minutes), cp = Number(a.credit_pct);
  if (!Number.isFinite(mins) || !Number.isFinite(cp) || typeof a.owed !== 'boolean') return [0, 0, 0];
  const close = Math.abs(mins - t.covered_minutes) <= (t.covered_minutes < 100 ? 5 : 0.05 * t.covered_minutes);
  return [+(a.owed === t.owed), +(Math.abs(cp - t.credit_pct) <= 0.01), +close];
}

export function score(byQuestion) { // byQuestion: [{q, services: [answer] | null, seconds, cost_usd}]
  let n = 0, v = 0, tier = 0, mins = 0, all3 = 0, caught = 0, owedTotal = 0, falseOwed = 0, cost = 0;
  const secs = [];
  for (const r of byQuestion) {
    if (r.seconds != null) secs.push(r.seconds);
    cost += r.cost_usd || 0;
    for (const t of r.q.truth) {
      const a = (r.services || []).find((x) => x && x.service === t.service);
      const m = marks(t, a);
      n++; v += m[0]; tier += m[1]; mins += m[2]; all3 += +(m[0] && m[1] && m[2]);
      owedTotal += +t.owed; caught += +(t.owed && a?.owed === true); falseOwed += +(!t.owed && a?.owed === true);
    }
  }
  secs.sort((a, b) => a - b);
  return { service_periods: n, verdict_right: v, tier_right: tier, minutes_right: mins, all_three_right: all3, owed_caught: caught, owed_total: owedTotal, said_owed_when_not: falseOwed,
    median_seconds: secs.length ? secs[Math.floor(secs.length / 2)] : null, cost_usd_total: +cost.toFixed(5), cost_usd_per_correct_period: all3 ? +(cost / all3).toFixed(6) : null };
}

const key = (r) => `${r.sample}|${r.vendor}|${r.period}`;
async function run() {
  const model = flag('model');
  const base = flag('base', 'https://openrouter.ai/api/v1');
  const apiKey = process.env.MODEL_API_KEY || (base.includes('nvidia') ? process.env.NVIDIA_API_KEY : process.env.OPENROUTER_API_KEY);
  if (!model || !apiKey) { console.error('usage: MODEL_API_KEY=... node scripts/model-bench.js --model <id> [--base <OpenAI-compatible URL>]'); process.exit(2); }
  const out = flag('out', path.join(DIR, 'answers', `${model.replace(/\//g, '_')}.jsonl`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map((l) => key(JSON.parse(l))) : []);
  for (const q of Q) {
    if (done.has(key(q))) continue;
    const rec = { sample: q.sample, vendor: q.vendor, period: q.period, model };
    for (let attempt = 1; attempt <= 2; attempt++) {
      const t0 = Date.now();
      try {
        const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(600000),
          body: JSON.stringify({ model, temperature: 0, max_tokens: 16000, messages: [{ role: 'system', content: RULES }, { role: 'user', content: q.question }] }) });
        const d = await r.json();
        if (!r.ok) { rec.error = `HTTP ${r.status} ${JSON.stringify(d).slice(0, 200)}`; if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 20000)); continue; } break; }
        Object.assign(rec, { content: d.choices?.[0]?.message?.content ?? null, usage: d.usage, seconds: (Date.now() - t0) / 1000, finish: d.choices?.[0]?.finish_reason, attempt });
        delete rec.error; break;
      } catch (e) { rec.error = String(e).slice(0, 200); await new Promise((ok) => setTimeout(ok, 20000)); }
    }
    fs.appendFileSync(out, JSON.stringify(rec) + '\n');
    console.log(`${q.vendor} ${q.period}: ${rec.error ? rec.error : `${rec.seconds.toFixed(1)} s`}`);
  }
  return out;
}

function scoreFile(file) {
  const recs = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const byKey = new Map(recs.map((r) => [key(r), r]));
  const rows = Q.map((q) => { const r = byKey.get(key(q)); const p = parse(r?.content); return { q, services: Array.isArray(p?.services) ? p.services : null, seconds: r?.seconds ?? null, cost_usd: Number(r?.usage?.cost || 0) }; });
  return { model: recs[0]?.model, questions: Q.length, answered: rows.filter((r) => r.services).length, ...score(rows) };
}

if (process.argv[1] && process.argv[1].endsWith('model-bench.js')) {
  if (args.includes('--engine')) console.log(JSON.stringify({ model: 'MONEY OWED rules engine', ...score(Q.map((q) => ({ q, services: q.engine, seconds: null, cost_usd: 0 }))) }, null, 1));
  else { const file = flag('score') || await run(); console.log(JSON.stringify(scoreFile(file), null, 1)); }
}
