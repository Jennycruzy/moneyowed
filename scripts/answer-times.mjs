// node scripts/answer-times.mjs [base] [out.json]: asks every example question of every miner twice and prints the time of each miner's answers
import fs from 'node:fs';
import { MINERS } from '../src/minerlist.js';
const base = process.argv[2] || 'https://moneyowed.vercel.app', out = [];
for (const m of MINERS) { const ts = []; let bad = 0;
  for (let round = 0; round < 2; round++) for (const [, q] of m.examples) { const t = Date.now();
    try { const r = await fetch(`${base}/miner/${m.path}?question=${encodeURIComponent(q)}`, { headers: { 'user-agent': 'curl/8' }, signal: AbortSignal.timeout(40000) }); const j = await r.json(); if (r.status !== 200 || !j.answer) bad++; } catch { bad++; }
    ts.push(Date.now() - t); }
  ts.sort((a, b) => a - b); out.push({ id: m.id, name: m.name, n: ts.length, median: ts[Math.floor(ts.length / 2)], slowest: ts.at(-1), bad });
  console.log(`${m.id} ${m.name.padEnd(28)} n=${ts.length} median ${String(ts[Math.floor(ts.length / 2)]).padStart(5)} ms  slowest ${String(ts.at(-1)).padStart(5)} ms  failed ${bad}`); }
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ base, at: new Date().toISOString(), questions: 'the example questions in src/minerlist.js, each asked twice', miners: out }, null, 1));
