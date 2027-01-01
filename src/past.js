// Reading a chain as it was: a block by its number or by a day, and what a contract said then. Old figures are stated only when two
// public nodes give the same answer, because a node that has thrown old data away can reply with a wrong zero.
import { rpc } from './chain.js';
import { datesIn } from './general.js';
const KEEP = { ethereum: ['https://1rpc.io/eth', 'https://rpc.mevblocker.io', 'https://eth.drpc.org'], base: ['https://mainnet.base.org', 'https://base.drpc.org', 'https://1rpc.io/base'], optimism: ['https://mainnet.optimism.io', 'https://optimism.drpc.org', 'https://1rpc.io/op'], arbitrum: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum.drpc.org', 'https://1rpc.io/arb'], polygon: ['https://polygon.drpc.org', 'https://1rpc.io/matic', 'https://polygon-bor-rpc.publicnode.com'], avalanche: ['https://api.avax.network/ext/bc/C/rpc', 'https://avalanche.drpc.org', 'https://avalanche-c-chain-rpc.publicnode.com'], bsc: ['https://bsc.drpc.org', 'https://bsc-dataseed.bnbchain.org', 'https://bsc-rpc.publicnode.com'] };
const nodes = (c) => KEEP[c.key] || c.rpc, heads = (c) => [...new Set([...c.rpc.filter((u) => !/drpc/.test(u)), ...nodes(c)])], rest = (ms) => new Promise((r) => { setTimeout(r, ms); }), hx = (n) => `0x${n.toString(16)}`, int = (h) => Number(BigInt(h));
// one call put to every node; the answer two of them share, and none when two of them differ. A busy node is asked again after a short rest
export function agreed(c, call, fetcher, key = (x) => x, from = nodes(c)) {
  return new Promise((done, fail) => { const got = []; let open = from.length, over = false; const end = (f, v) => { if (!over) { over = true; f(v); } };
    for (const u of from) (async () => { for (let i = 0; i < 4 && !over; i += 1) { const x = await rpc(u, [call], fetcher).then((y) => y[0], () => null); if (x && !(x instanceof Error) && x !== '0x') return x; await rest(250 + i * 350); } return null; })().then((x) => { open -= 1; if (x) { const twin = got.find((y) => key(y) === key(x)); if (twin) end(done, x); else if (got.length) end(fail, new Error('two nodes differ')); got.push(x); } if (!open) end(fail, new Error('fewer than two nodes answered')); });
  });
}
export const blockAt = (c, n, fetcher) => agreed(c, ['eth_getBlockByNumber', [hx(n), false]], fetcher, (b) => b.hash, heads(c)).then((b) => ({ n: int(b.number), at: int(b.timestamp), fee: b.baseFeePerGas ? int(b.baseFeePerGas) / 1e9 : null }));
// one node is enough while closing in, because the block found is read again from two
async function any(c, call, fetcher) { for (let i = 0; i < 2; i += 1) { for (const u of heads(c)) { const x = await rpc(u, [call], fetcher).then((y) => y[0], () => null); if (x && !(x instanceof Error)) return x; } await rest(300); } throw new Error('no block'); }
// the first block made at or after a moment, found by closing in on it from both sides
export async function blockOn(c, ts, fetcher) {
  const get = async (n) => { const b = await any(c, ['eth_getBlockByNumber', [n === 'latest' ? n : hx(n), false]], fetcher); return { n: int(b.number), at: int(b.timestamp) }; };
  let hi = await get('latest'), lo = await get(1); if (ts <= lo.at || ts > hi.at) throw new Error('outside the chain');
  for (let i = 0; i < 40 && hi.n - lo.n > 1; i += 1) { const g = lo.n + Math.round(((ts - lo.at) / Math.max(1, hi.at - lo.at)) * (hi.n - lo.n)), step = Math.max(1, Math.floor((hi.n - lo.n) / 50)), k = i % 3 === 2 ? Math.floor((lo.n + hi.n) / 2) : g + (i % 2 ? step : -step), m = await get(Math.min(hi.n - 1, Math.max(lo.n + 1, k))); if (m.at >= ts) hi = m; else lo = m; }
  return blockAt(c, hi.n, fetcher);
}
// the block numbers, or the day and hour, that a question names
export const blocksIn = (t) => [...new Set([...t.matchAll(/\bblocks?\s*(?:number|height|no\.?)?\s*#?\s*(\d{1,3}(?:,\d{3})+|\d{5,})((?:\s*(?:,|and|to|or)\s*#?(?:\d{1,3}(?:,\d{3})+|\d{5,}))*)/gi)].flatMap((m) => `${m[1]} ${m[2] || ''}`.match(/\d{1,3}(?:,\d{3})+|\d{5,}/g)).map((x) => +x.replace(/,/g, '')))].slice(0, 4);
export function momentIn(t, now) { const d = datesIn(t)[0]?.iso; if (!d || d >= now.toISOString().slice(0, 10)) return null; const h = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(t), noon = /\bnoon\b|\bmidday\b/i.test(t), mid = /\bmidnight\b/i.test(t); return { day: d, set: !!(h || noon || mid), ts: Date.parse(`${d}T00:00:00Z`) / 1000 + (h ? +h[1] * 3600 + +h[2] * 60 : noon ? 43200 : 0) }; }
