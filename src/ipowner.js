// Which network an internet address belongs to: IPtoASN's table (iptoasn.com), which its author gives to the public domain
// (PDDL 1.0). The table is fetched once a day and kept, so the address asked about is never sent anywhere.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

const DAY = 864e5, gunzip = promisify(zlib.gunzip), URLS = { 4: 'https://iptoasn.com/data/ip2asn-v4.tsv.gz', 6: 'https://iptoasn.com/data/ip2asn-v6.tsv.gz' }, MIN = { 4: 200000, 6: 50000 };
const DIR = () => (process.env.MONEYOWED_DATA ? path.join(process.env.MONEYOWED_DATA, 'ipfeeds') : null);
export const num4 = (ip) => ip.split('.').reduce((n, x) => n * 256 + +x, 0);
export function num6(ip) {
  let s = ip.toLowerCase(); const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s); if (v4) { const n = num4(v4[1]); s = `${s.slice(0, -v4[1].length)}${Math.floor(n / 65536).toString(16)}:${(n % 65536).toString(16)}`; }
  const [a, b] = s.split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [], all = b === undefined ? l : [...l, ...Array(8 - l.length - r.length).fill('0'), ...r];
  return all.reduce((n, x) => (n << 16n) + BigInt(parseInt(x || '0', 16)), 0n);
}
// rows: first address, last address, network number, country, name. Kept as sorted numbers; the text is held once per network.
export async function readTable(text, v) {
  const from = [], to = [], who = [], names = new Map(); let i = 0, n = 0;
  while (i < text.length) {
    let j = text.indexOf('\n', i); if (j < 0) j = text.length; const c = text.slice(i, j).split('\t'); i = j + 1;
    if (c.length >= 5 && +c[2] > 0) { from.push(v === 4 ? num4(c[0]) : num6(c[0])); to.push(v === 4 ? num4(c[1]) : num6(c[1])); who.push(+c[2]); if (!names.has(+c[2])) names.set(+c[2], [c[4].trim(), c[3]]); }
    if (++n % 20000 === 0) await new Promise((ok) => { setImmediate(ok); });
  }
  return { size: from.length, from: v === 4 ? Float64Array.from(from) : from, to: v === 4 ? Float64Array.from(to) : to, who: Uint32Array.from(who), names };
}
export function rowOf(t, ip) {
  const k = net.isIPv6(ip) ? num6(ip) : num4(ip); let lo = 0, hi = t.size - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (t.from[m] > k) hi = m - 1; else if (t.to[m] < k) lo = m + 1; else { const [holder, cc] = t.names.get(t.who[m]); return { asn: t.who[m], holder, cc }; } }
  return null;
}
const kept = new Map(), busy = new Map();
export async function table(v, fetcher = fetch) {
  const c = kept.get(v); if (c && Date.now() - c.at < DAY) return c.data; if (busy.has(v)) return busy.get(v);
  const run = (async () => {
    const dir = DIR(), file = dir && path.join(dir, `ip2asn-v${v}.tsv.gz`), read = async (b) => { const d = await readTable((await gunzip(b)).toString('utf8'), v); if (d.size < MIN[v]) throw new Error('table too short'); return d; };
    if (!c && file) try { const at = fs.statSync(file).mtimeMs; if (Date.now() - at < DAY) { const data = await read(fs.readFileSync(file)); kept.set(v, { at, data }); return data; } } catch { /* not kept yet */ }
    try {
      const r = await fetcher(URLS[v], { headers: { 'user-agent': 'list-reader/1.0' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const b = Buffer.from(await r.arrayBuffer()), data = await read(b); kept.set(v, { at: Date.now(), data });
      if (dir) try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${file}.new`, b); fs.renameSync(`${file}.new`, file); } catch { /* memory is enough */ } return data;
    } catch (e) { if (c && Date.now() - c.at < 7 * DAY) return c.data; if (!c && file) try { if (Date.now() - fs.statSync(file).mtimeMs < 7 * DAY) { const data = await read(fs.readFileSync(file)); kept.set(v, { at: Date.now() - DAY + 36e5, data }); return data; } } catch { /* none kept */ } throw e; }
  })();
  busy.set(v, run); try { return await run; } finally { busy.delete(v); }
}
// a stale table answers at once while a new one is fetched; the first read of all is given `wait` ms
export async function networkOf(ip, { wait = 4000 } = {}) {
  const v = net.isIPv6(ip) ? 6 : 4, c = kept.get(v), next = table(v); if (c) { next.catch(() => {}); return rowOf(c.data, ip); }
  next.catch(() => {}); const t = await Promise.race([next, new Promise((_, no) => { setTimeout(no, wait, new Error('slow')).unref(); })]); return rowOf(t, ip);
}
export async function nameOfNetwork(asn) { for (const v of [4, 6]) try { const n = (await table(v)).names.get(asn); if (n) return { asn, holder: n[0], cc: n[1] }; } catch { /* the other table may have it */ } return null; }
