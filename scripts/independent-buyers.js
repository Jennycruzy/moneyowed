#!/usr/bin/env node
// Who paid our miner through Telegraph, read only from Telegraph's public records.
// 1. pages through the node's public question feed and keeps every ask Telegraph routed to our miner;
// 2. looks up each ask's signal to get the wallet that paid for it;
// 3. splits our own wallet(s) from everyone else.
// No key or wallet needed. Usage:
//   node scripts/independent-buyers.js [--hours 240] [--miner moneyowed-sla] [--ours 0x2d87...,0x...] [--out evidence/independent-buyers.json]
import fs from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const NODE = arg('node', 'https://devnode.telegraphprotocol.com');
const HOURS = Number(arg('hours', '240'));
const MINER = arg('miner', 'moneyowed-sla');
const OURS = new Set(arg('ours', '0x2d87b538e3bed8c9c44df502b3a816d76da09a31').toLowerCase().split(',').filter(Boolean));
const OUT = arg('out', null);
const H = { 'user-agent': 'curl/8', accept: 'application/json' };

async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: H });
      if (r.ok) return r.json();
      if (r.status === 404) return null;
    } catch {}
    await new Promise((s) => setTimeout(s, 800 * (i + 1)));
  }
  throw new Error(`failed: ${url}`);
}

const first = await get(`${NODE}/daemon/api/questions?since_hours=${HOURS}&limit=100&offset=0`);
const total = first.total;
const asks = new Map();
const keep = (rows) => { for (const r of rows || []) if (r.routing?.miner_slug === MINER) asks.set(r.signal_hash, r); };
keep(first.results);
const offsets = []; for (let o = 100; o < total; o += 100) offsets.push(o);
for (let i = 0; i < offsets.length; i += 8) {
  const pages = await Promise.all(offsets.slice(i, i + 8).map((o) => get(`${NODE}/daemon/api/questions?since_hours=${HOURS}&limit=100&offset=${o}`)));
  for (const p of pages) keep(p?.results);
}

const rows = [];
for (const [hash, r] of asks) {
  const s = await get(`${NODE}/engine/v1/signal/${hash}`);
  const wallet = (s?.signal?.wallet_address || s?.payload?.wallet_address || '').toLowerCase() || null;
  rows.push({ at: r.created_at, intent: r.routing?.intent, status: r.status, wallet, ours: wallet ? OURS.has(wallet) : null, signal_hash: hash, question: String(r.question?.text || '').slice(0, 160) });
}
rows.sort((a, b) => a.at.localeCompare(b.at));

const outside = rows.filter((r) => r.ours === false);
const byWallet = {};
for (const r of outside) byWallet[r.wallet] = (byWallet[r.wallet] || 0) + 1;
// retention: for each outside wallet, how many asks, on how many different UTC days, first and last, which intents
const retention = Object.keys(byWallet).map((w) => {
  const mine = outside.filter((r) => r.wallet === w);
  const days = [...new Set(mine.map((r) => r.at.slice(0, 10)))].sort();
  return { wallet: w, asks: mine.length, days: days.length, first: days[0], last: days.at(-1), intents: [...new Set(mine.map((r) => r.intent))].sort() };
}).sort((a, b) => b.days - a.days || b.asks - a.asks);
const summary = {
  miner: MINER,
  window_hours: HOURS,
  feed_asks_scanned: total,
  asks_routed_to_miner: rows.length,
  from_our_wallets: rows.filter((r) => r.ours === true).length,
  from_other_wallets: outside.length,
  other_wallets: Object.keys(byWallet).length,
  by_wallet: byWallet,
  by_intent: outside.reduce((m, r) => ((m[r.intent] = (m[r.intent] || 0) + 1), m), {}),
  wallets_back_on_another_day: retention.filter((x) => x.days >= 2).length,
  wallets_with_3_or_more_asks: retention.filter((x) => x.asks >= 3).length,
  outside_days_with_asks: new Set(outside.map((r) => r.at.slice(0, 10))).size,
  retention,
  checked_at: new Date().toISOString(),
  how_to_check_one: `${NODE}/engine/v1/signal/<signal_hash> shows the paying wallet`,
};
console.log(JSON.stringify(summary, null, 2));
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ summary, asks: rows }, null, 2) + '\n');
