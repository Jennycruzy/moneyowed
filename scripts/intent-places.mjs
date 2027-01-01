// Where each Part 2 miner stands on its intent over Telegraph's last scoring rounds: its mean score, and its
// place among the miners scored in at least three of those rounds. One round is one question, so a mean over
// many rounds says more than any single round.
// Usage: node scripts/intent-places.mjs [rounds=12] [out.json]
import fs from 'node:fs';
import { MINERS } from '../src/minerlist.js';

const NODE = process.env.TELEGRAPH_NODE || 'https://devnode.telegraphprotocol.com', n = Number(process.argv[2]) || 12, out = process.argv[3];
const get = async (url) => { const r = await fetch(url, { headers: { 'user-agent': 'curl/8' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`); return r.json(); };
const round = (x) => Math.round(x * 1e4) / 1e4, ord = (k) => `${k}${k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th'}`;

const rows = [];
async function read(m, at) {
  const all = []; for (let offset = 0; offset < 4000; offset += 500) { const d = await get(`${NODE}/scores?intent=${m.intent}&limit=500&offset=${offset}`); all.push(...(d.scores || [])); if ((d.scores || []).length < 500) break; const e = all.map((x) => Number(x.epoch_id)); if (e.every((x, i) => !i || x <= e[i - 1]) && new Set(e).size > n) break; } // newest first: enough rounds read
  const epochs = [...new Set(all.map((s) => Number(s.epoch_id)))].sort((a, b) => b - a).slice(0, n), by = new Map();
  for (const s of all) { if (!epochs.includes(Number(s.epoch_id))) continue; const k = `${s.miner_slug} ${s.epoch_id}`; if (!by.has(k)) by.set(k, []); by.get(k).push(Number(s.score)); }
  // this miner's best round among those counted, with its rank in that round
  const own = all.filter((x) => x.miner_slug === m.slug && epochs.includes(Number(x.epoch_id))).sort((a, b) => Number(b.score) - Number(a.score) || Number(b.epoch_id) - Number(a.epoch_id))[0], best = own ? { round: Number(own.epoch_id), score: round(Number(own.score)), rank: Number(own.rank), of: all.filter((x) => Number(x.epoch_id) === Number(own.epoch_id)).length } : null;
  const per = new Map(); for (const [k, v] of by) { const slug = k.split(' ')[0]; if (!per.has(slug)) per.set(slug, []); per.get(slug).push(v.reduce((a, x) => a + x, 0) / v.length); }
  const table = [...per].filter(([, v]) => v.length >= 3).map(([slug, v]) => ({ slug, rounds: v.length, mean: round(v.reduce((a, x) => a + x, 0) / v.length) })).sort((a, b) => b.mean - a.mean);
  // miners with the same mean share a place: the place is one more than the number of miners ahead
  const mine = table.find((x) => x.slug === m.slug) || null, i = mine ? table.filter((x) => x.mean > mine.mean).length : -1, shared = mine ? table.filter((x) => x.mean === mine.mean).length : 0;
  rows[at] = ({ id: m.id, slug: m.slug, intent: m.intent, from_round: epochs.at(-1) ?? null, to_round: epochs[0] ?? null, rounds_scored: mine?.rounds ?? (per.get(m.slug)?.length || 0), mean: mine?.mean ?? null, place: mine ? i + 1 : null, shared_with: mine && shared > 1 ? shared - 1 : 0, of: table.length, best_round: best, leader: table[0] ? { slug: table[0].slug, mean: table[0].mean } : null });
}
// four intents at a time, so the node is not flooded
const queue = MINERS.map((m, i) => [m, i]); await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await read(...queue.shift()); }));
const doc = { read_at: new Date().toISOString(), node: NODE, counted_rounds: n, rule: 'place among miners scored in at least three of the counted rounds, by mean score', miners: rows };
if (out) fs.writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`Read ${doc.read_at} from ${NODE}; the last ${n} rounds of each intent\n`);
console.log('| Miner | Rounds scored | Mean score | Place on its intent | Leader\'s mean | Best round |');
console.log('|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.id} ${r.slug.replace('moneyowed-', '')} | ${r.rounds_scored} | ${r.mean ?? 'not placed'} | ${r.place ? `${ord(r.place)} of ${r.of}${r.shared_with ? `, shared with ${r.shared_with}` : ''}` : 'not placed'} | ${r.leader ? r.leader.mean : ''} | ${r.best_round ? `${r.best_round.score} in ${r.best_round.round}, ranked ${ord(r.best_round.rank)} of ${r.best_round.of}` : ''} |`);
