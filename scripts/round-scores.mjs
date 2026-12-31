// How Telegraph's own scoring rounds went for each miner: the mean over the last rounds, how many
// reached 0.7, how many scored nothing, and the newest round with its rank.
// Usage: node scripts/round-scores.mjs [rounds=15] [out.json]
import fs from 'node:fs';
import { MINERS } from '../src/minerlist.js';

const NODE = process.env.TELEGRAPH_NODE || 'https://devnode.telegraphprotocol.com', n = Number(process.argv[2]) || 15, out = process.argv[3];
const get = async (url) => { const r = await fetch(url, { headers: { 'user-agent': 'curl/8' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`); return r.json(); };
const round = (x) => Math.round(x * 1e4) / 1e4;

const rows = [];
for (const m of MINERS) {
  const d = await get(`${NODE}/scores?miner=${m.slug}&intent=${m.intent}&limit=500`), by = new Map();
  for (const s of d.scores || []) { if (!by.has(s.epoch_id)) by.set(s.epoch_id, []); by.get(s.epoch_id).push(s); }
  // one figure per round: the mean of what was scored in it
  const rounds = [...by].map(([epoch, list]) => ({ round: epoch, score: round(list.reduce((a, s) => a + s.score, 0) / list.length), rank: Math.min(...list.map((s) => s.rank ?? 99)), at: list[0].scored_at })).sort((a, b) => b.round - a.round);
  const last = rounds.slice(0, n), mean = last.length ? round(last.reduce((a, r) => a + r.score, 0) / last.length) : null;
  rows.push({ id: m.id, slug: m.slug, intent: m.intent, rounds_scored: rounds.length, counted: last.length, mean, at_or_over_0_7: last.filter((r) => r.score >= 0.7).length, zero: last.filter((r) => r.score === 0).length, newest: last[0] || null, last: last.map((r) => ({ round: r.round, score: r.score, rank: r.rank })) });
}
const doc = { read_at: new Date().toISOString(), node: NODE, counted_rounds: n, miners: rows };
if (out) fs.writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`Rounds read ${doc.read_at} from ${NODE}; the last ${n} rounds of each miner\n`);
console.log('| Miner | Rounds | Mean | At 0.7 or more | Scored 0 | Newest round |');
console.log('|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.id} ${r.slug.replace('moneyowed-', '')} | ${r.counted} | ${r.mean ?? 'not scored'} | ${r.at_or_over_0_7} | ${r.zero} | ${r.newest ? `${r.newest.round}: ${r.newest.score}, rank ${r.newest.rank}` : 'none'} |`);
