// Re-reads the page behind every link in links/companies.json and checks that each quote is still on it, word for word.
//   node scripts/links-check.js            all links
//   node scripts/links-check.js Bunnings   only links that name this company
// PDF sources need pdftotext (poppler). A page that refuses is reported as unread, never as confirmed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const plain = (s) => String(s).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(?:rsquo|lsquo|apos);/g, "'").replace(/&(?:ldquo|rdquo|quot);/g, '"').replace(/&nbsp;/g, ' ').replace(/&(?:ndash|mdash);/g, '-').replace(/&trade;/g, '').replace(/&amp;/g, '&')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[\u200b\u00ad\ufeff]/g, '').replace(/\s+/g, ' ').replace(/ ([.,;:)'])/g, '$1').toLowerCase().trim();

async function read(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; linkcheck/1.0)' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.subarray(0, 5).toString() !== '%PDF-') return plain(b.toString('utf8').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkpdf-'));
  try { fs.writeFileSync(path.join(dir, 'a.pdf'), b); return plain(execFileSync('pdftotext', [path.join(dir, 'a.pdf'), '-'], { maxBuffer: 1 << 26 }).toString()); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const only = (process.argv[2] || '').toLowerCase();
const { links } = JSON.parse(fs.readFileSync(new URL('../links/companies.json', import.meta.url), 'utf8'));
const mine = links.filter((l) => !only || `${l.buyer} ${l.supplier}`.toLowerCase().includes(only));
const pages = new Map(await Promise.all([...new Set(mine.map((l) => l.source_url))].map(async (u) => [u, await read(u).catch((e) => e)])));
const count = { confirmed: 0, missing: 0, unread: 0 };
for (const l of mine) {
  const page = pages.get(l.source_url);
  const gone = page instanceof Error ? [] : [l.quote, l.named_as, l.value_quote, l.impact?.quote].filter((q) => q && !page.includes(plain(q)));
  const state = page instanceof Error ? 'unread' : gone.length ? 'missing' : 'confirmed';
  count[state] += 1;
  if (state !== 'confirmed') console.log(`${state}: ${l.supplier} -> ${l.buyer}  ${l.source_url}  ${page instanceof Error ? page.message : gone.join(' | ')}`);
}
console.log(`${mine.length} links: ${count.confirmed} confirmed, ${count.missing} missing a quote, ${count.unread} unread`);
process.exitCode = count.missing ? 1 : 0;
