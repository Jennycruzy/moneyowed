// Builds the stored list of the payment number check: card prefixes with their issuer.
// Usage: node src/paybuild.js data/payment
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BINS = 'https://raw.githubusercontent.com/venelinkochev/bin-list-data/master/bin-list-data.csv';
const cells = (l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').replace(/""/g, '"').replace(/\s+/g, ' ').trim()), order = (a) => [...new Map(a.map((x) => [x[0], x])).values()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map((x) => x.join('\t')).join('\n') + '\n';
export const binRows = (csv) => order(csv.split('\n').slice(1).map((l) => cells(l.trim())).filter((c) => /^\d{6,8}$/.test(c[0])).map((c) => [c[0], c[1], c[2], c[3], c[4], c[7]]));
async function main(dir) {
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r.text(); }, b = await get(BINS), out = { 'bins.tsv': [binRows(b), 300000] };
  fs.mkdirSync(dir, { recursive: true }); for (const [f, [t, min]] of Object.entries(out)) { const n = t.split('\n').length - 1; if (n < min) throw new Error(`${f}: only ${n} rows`); fs.writeFileSync(path.join(dir, `${f}.new`), t); fs.renameSync(path.join(dir, `${f}.new`), path.join(dir, f)); console.log(f, n); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2] || 'data/payment');
