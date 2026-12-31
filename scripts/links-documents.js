// Pull the public lists that name who relies on a provider, each kept with its source link and the date read:
//   Australia Post's published eCommerce integration partners
// Names and the publisher's own words only: no value is published in these lists and none is added.
// Usage: node scripts/links-documents.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.MONEYOWED_DATA || path.join(ROOT, 'data'));
const DIR = path.join(DATA, 'links', 'documents');
const UA = { 'user-agent': 'moneyowed-links/1.0' };

async function get(url, as = 'text') {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000), redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return as === 'json' ? r.json() : r.text();
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export function auspostRows(page) {
  const i = page.indexOf('See all eCommerce partners');
  if (i < 0) return [];
  const rest = page.slice(i);
  const end = rest.search(/<\/div>\s*<\/div>\s*<\/div>/);
  const names = [...rest.slice(0, end > 0 ? end : 80000).matchAll(/<p[^>]*>(.*?)<\/p>/gs)].map((m) => decode(m[1].replace(/<[^>]+>/g, ''))).filter((n) => n && n.length <= 60 && !/[.!?]$/.test(n.replace(/^\./, '')));
  return [...new Set(names)].map((counterpart) => ({ counterpart }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(DIR, { recursive: true });
  const now = new Date().toISOString();
  const save = (file, body) => { fs.writeFileSync(path.join(DIR, `${file}.tmp`), JSON.stringify(body, null, 1)); fs.renameSync(path.join(DIR, `${file}.tmp`), path.join(DIR, file)); console.log(file, body.links.length, 'links'); };
  const jobs = {
    async auspost() {
      const url = 'https://auspost.com.au/business/grow-your-business/shipping-integration';
      const links = auspostRows(await get(url));
      if (links.length < 20) throw new Error(`only ${links.length} Australia Post rows: the page has changed, keeping the last file`);
      save('australia-post-partners.json', { organisation: 'Australia Post', relation: 'listed by Australia Post as an eCommerce integration partner', source_title: 'Australia Post shipping integration: Our eCommerce partners', source_url: url, retrieved_at: now,
        note: 'The page lists platforms that connect to Australia Post shipping accounts. It gives names only: no dates, contract terms or volumes.', links });
    },
  };
  let failed = 0;
  for (const [name, job] of Object.entries(jobs)) { try { await job(); } catch (e) { failed += 1; console.error(name, 'failed:', e.message); } }
  process.exit(failed === Object.keys(jobs).length ? 1 : 0);
}
