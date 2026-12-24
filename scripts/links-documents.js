// Pull the public lists that name who relies on a provider, each kept with its source link and the date read:
//   AWS customer stories tagged Australia (the feed behind aws.amazon.com/solutions/case-studies)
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

export function awsRows(pages) {
  const seen = new Map();
  for (const j of pages) for (const it of j.items || []) {
    const f = it.item?.additionalFields || {};
    const name = String(f['customer-name'] || '').trim();
    if (!name || !f.headlineUrl) continue;
    const row = { counterpart: name, detail: decode(String(f.headline || '')), published: f.sortDate || null, industry: f.industry || null, kind: f.contentType || null, source_url: String(f.headlineUrl).replace(/[?&](did|trk)=[^&]*/g, '').replace(/\?$/, '') };
    const key = name.toLowerCase();
    const prev = seen.get(key);
    if (!prev) seen.set(key, { ...row, stories: 1 });
    else { prev.stories += 1; if ((row.published || '') > (prev.published || '')) Object.assign(prev, row, { stories: prev.stories }); }
  }
  return [...seen.values()].sort((a, b) => a.counterpart.localeCompare(b.counterpart));
}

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
    async aws() {
      const base = 'https://aws.amazon.com/api/dirs/items/search?item.directoryId=customer-references&sort_by=item.additionalFields.sortDate&sort_order=desc&size=100&item.locale=en_US&tags.id=GLOBAL%23location%23australia';
      const pages = [];
      for (let p = 0; p < 10; p++) { const j = await get(`${base}&page=${p}`, 'json'); pages.push(j); if ((p + 1) * 100 >= (j.metadata?.totalHits || 0)) break; }
      const links = awsRows(pages);
      if (links.length < 20) throw new Error(`only ${links.length} AWS rows: the feed has changed, keeping the last file`);
      save('aws-australia.json', { organisation: 'Amazon Web Services', relation: 'named by AWS as a customer in Australia', source_title: 'AWS customer stories, location Australia', source_url: 'https://aws.amazon.com/solutions/case-studies/', feed_url: `${base}&page=0`, retrieved_at: now, stories: pages[0].metadata?.totalHits || null,
        note: 'A customer story shows the organisation uses AWS for the work described. It does not say which AWS region it runs in, how much of its systems are on AWS, or what it pays.', links });
    },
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
