// Builds the two stored lists of the payment number check: card prefixes with their issuer, and US routing numbers with their bank.
// Usage: node src/paybuild.js data/payment
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BINS = 'https://raw.githubusercontent.com/venelinkochev/bin-list-data/master/bin-list-data.csv', FED = 'https://raw.githubusercontent.com/moov-io/fed/master/data/';
const cells = (l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').replace(/""/g, '"').replace(/\s+/g, ' ').trim()), order = (a) => [...new Map(a.map((x) => [x[0], x])).values()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map((x) => x.join('\t')).join('\n') + '\n';
export const binRows = (csv) => order(csv.split('\n').slice(1).map((l) => cells(l.trim())).filter((c) => /^\d{6,8}$/.test(c[0])).map((c) => [c[0], c[1], c[2], c[3], c[4], c[7]]));
// fixed columns: the ACH file gives number and name, the Fedwire file number, short name, name, state and city
export function routeRows(ach, wire) {
  const m = new Map(); for (const l of ach.split('\n')) if (/^\d{9}/.test(l)) m.set(l.slice(0, 9), [l.slice(0, 9), l.slice(35, 71).trim(), 'A', '']);
  for (const l of wire.split('\n')) if (/^\d{9}/.test(l)) { const k = l.slice(0, 9), x = m.get(k) || [k, '', '', '']; m.set(k, [k, l.slice(27, 63).trim() || x[1], `${x[2]}${l[90] === 'Y' ? 'W' : ''}`, '']); } return order([...m.values()]);
}
async function main(dir) {
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r.text(); }, [b, a, w] = await Promise.all([get(BINS), get(`${FED}FedACHdir.txt`), get(`${FED}fpddir.txt`)]), out = { 'bins.tsv': [binRows(b), 300000], 'routing.tsv': [routeRows(a, w), 15000] };
  fs.mkdirSync(dir, { recursive: true }); for (const [f, [t, min]] of Object.entries(out)) { const n = t.split('\n').length - 1; if (n < min) throw new Error(`${f}: only ${n} rows`); fs.writeFileSync(path.join(dir, `${f}.new`), t); fs.renameSync(path.join(dir, `${f}.new`), path.join(dir, f)); console.log(f, n); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2] || 'data/payment');
