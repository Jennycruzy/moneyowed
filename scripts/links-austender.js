// Pull Australian federal contract notices (AusTender, Department of Finance, CC BY 3.0 AU) month by month
// and keep the fields a supplier link needs: who bought, who supplied, their ABNs, the value, the dates.
// Usage: node scripts/links-austender.js 2026-01 2026-12   (a month pulled after it ended is skipped; an open month is pulled again)
//        node scripts/links-austender.js                    (last month and this month: the daily run)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.MONEYOWED_DATA || path.join(ROOT, 'data'));
const DIR = path.join(DATA, 'links', 'austender');
const API = 'https://api.tenders.gov.au/ocds/findByDates/contractPublished';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let a = 0; a < 4; a++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'moneyowed-links/1.0' }, signal: AbortSignal.timeout(90000) });
      if (r.status === 400) return { releases: [], empty: true };   // a day with nothing published answers 400
      if (r.ok) return await r.json();
      if (r.status < 500 && r.status !== 429) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (a === 3) throw e; }
    await sleep(4000 * (a + 1));
  }
  throw new Error(`no answer from ${url}`);
}

const abn = (p) => (p?.additionalIdentifiers || []).find((x) => x.scheme === 'AU-ABN')?.id || null;

export function slim(r) {
  const parties = r.parties || [];
  const buyer = parties.find((p) => (p.roles || []).includes('procuringEntity')) || parties.find((p) => (p.roles || []).includes('buyer'));
  const supplier = parties.find((p) => (p.roles || []).includes('supplier'));
  const c = (r.contracts || [])[0] || {};
  const amount = Number(c.value?.amount);
  return {
    cn: c.id || null, published: r.date || null, tag: (r.tag || [])[0] || null,
    buyer: buyer?.name || null, buyer_abn: abn(buyer), supplier: supplier?.name || null, supplier_abn: abn(supplier),
    value_aud: Number.isFinite(amount) && (c.value?.currency || 'AUD') === 'AUD' ? amount : null,
    start: c.period?.startDate || null, end: c.period?.endDate || null,
    desc: c.description ? String(c.description).replace(/\s+/g, ' ').trim().slice(0, 160) : null,
    unspsc: c.items?.[0]?.classification?.id || null,
  };
}

async function month(ym) {
  const [y, m] = ym.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const rows = []; const seen = new Set();
  for (let d = 1; d <= days; d++) {
    const from = new Date(Date.UTC(y, m - 1, d)), to = new Date(Date.UTC(y, m - 1, d + 1));
    if (from > new Date()) break;
    let url = `${API}/${from.toISOString().slice(0, 19)}Z/${to.toISOString().slice(0, 19)}Z`;
    while (url) {
      const j = await get(url);
      for (const r of j.releases || []) { const s = slim(r); const k = `${s.cn}|${s.published}`; if (s.cn && !seen.has(k)) { seen.add(k); rows.push(s); } }
      url = j.links?.next || null;
      await sleep(150);
    }
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let [from, to] = process.argv.slice(2);
  if (!from) {   // no months given: last month and this month, which is what a daily run needs
    const d = new Date();
    to = d.toISOString().slice(0, 7);
    from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  }
  if (!/^\d{4}-\d{2}$/.test(from || '') || !/^\d{4}-\d{2}$/.test(to || '')) { console.error('usage: node scripts/links-austender.js 2026-01 2026-12'); process.exit(1); }
  fs.mkdirSync(DIR, { recursive: true });
  const now = new Date().toISOString().slice(0, 7);
  let [y, m] = from.split('-').map(Number);
  for (;;) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    if (ym > to || ym > now) break;
    const f = path.join(DIR, `${ym}.json`);
    // a month is final once it was pulled after its last day
    const closes = new Date(Date.UTC(y, m, 1, 6)).toISOString();
    let done = false;
    try { done = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).pulled_at >= closes; } catch { /* unreadable file: pull again */ }
    if (done) console.log(ym, 'on disk');
    else {
      const rows = await month(ym);
      fs.writeFileSync(`${f}.tmp`, JSON.stringify({ source: 'AusTender OCDS API, Department of Finance', licence: 'CC BY 3.0 AU', month: ym, pulled_at: new Date().toISOString(), contracts: rows }));
      fs.renameSync(`${f}.tmp`, f);
      console.log(ym, rows.length, 'contract notices');
    }
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
}
