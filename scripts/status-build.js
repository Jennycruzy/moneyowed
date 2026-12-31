// Build data/status/<provider>.json: each provider's own published incidents, with the time of every post.
// Reads the raw archive only, so the store can always be rebuilt from the archived bytes.
// Usage: node scripts/status-build.js [--collect] [--recent] [provider ...]
//   --collect  first fetch the status-only providers (src/vendors.js STATUS_ONLY) into the archive
//   --recent   with --collect: only last month and this month (the hourly run)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Archive, fetchRaw } from '../src/archive.js';
import { ALL_SOURCES, STATUS_ONLY } from '../src/vendors.js';
import { collectStatuspage } from '../src/sources/statuspage.js';
import { readIncidents } from '../src/store.js';
import { statuspageEvent, awsEvents, gcpEvent, azureEvents, writeStatus, readStatus, STATUS_PAGE, NOT_KEPT } from '../src/statusstore.js';

const args = process.argv.slice(2);
const collect = args.includes('--collect');
const recent = args.includes('--recent');
const only = args.filter((a) => !a.startsWith('--'));
const want = (v) => !only.length || only.includes(v.vendor);
const now = new Date();
const archive = new Archive();

function readIndex() {
  const latest = new Map();
  const checked = new Map();
  // every archived copy of the files that show what a page listed at a given time, oldest first
  const all = new Map();
  if (!fs.existsSync(archive.indexFile)) return { latest, checked, all };
  for (const line of fs.readFileSync(archive.indexFile, 'utf8').split('\n')) {
    if (!line) continue;
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    const k = `${r.vendor}\u0000${r.name}`;
    if (!latest.has(k) || latest.get(k).fetched_at < r.fetched_at) latest.set(k, r);
    if (!checked.has(r.vendor) || checked.get(r.vendor) < r.fetched_at) checked.set(r.vendor, r.fetched_at);
    if (r.name === 'unresolved.json' || r.name.startsWith('history-page-')) { if (!all.has(r.vendor)) all.set(r.vendor, []); all.get(r.vendor).push(r); }
  }
  for (const list of all.values()) list.sort((a, b) => a.fetched_at.localeCompare(b.fetched_at));
  return { latest, checked, all };
}

let failed = 0;
const fullSince = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth() - 1, 1));
const collectedFrom = new Map();
if (collect) {
  const { latest } = readIndex();
  for (const v of STATUS_ONLY.filter(want)) {
    // A provider with nothing archived yet gets its full history first, whatever the flag says.
    const first = ![...latest.keys()].some((k) => k.startsWith(`${v.vendor}\u0000incident-`)) && !readStatus(v.vendor);
    const since = recent && !first ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)) : fullSince;
    const settled = new Set();
    if (recent && !first) {
      for (const [k, r] of latest) {
        if (!k.startsWith(`${v.vendor}\u0000incident-`)) continue;
        try {
          const j = JSON.parse(archive.read(r)); const inc = j.incident || j;
          if (inc.resolved_at && new Date(r.fetched_at) - new Date(inc.resolved_at) > 2 * 86400000) settled.add(r.name);
        } catch { /* unreadable copy: fetch again */ }
      }
    }
    const t0 = Date.now();
    try {
      const res = await collectStatuspage(v, archive, { since, log: (m) => console.error(m), skip: (code) => settled.has(`incident-${code}.json`) });
      if (since === fullSince) collectedFrom.set(v.vendor, since.toISOString());
      console.log(`${v.vendor}: fetched ${res.incidents.length} incidents since ${since.toISOString().slice(0, 10)} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    } catch (e) {
      failed++;
      console.log(`${v.vendor}: FETCH FAILED ${e.message}`);
    }
  }
}

if (collect) {
  // What each status page lists as open right now. Archived like every other read, so the record can show when an
  // incident was last seen open, and when the page stopped listing one it never gave an end for.
  for (const v of [...ALL_SOURCES, ...STATUS_ONLY].filter((x) => x.source === 'statuspage' && x.host).filter(want)) {
    const url = `https://${v.host}/api/v2/incidents/unresolved.json`;
    try {
      const buf = await fetchRaw(url, { tries: 2, timeoutMs: 15000 });
      JSON.parse(buf);
      archive.save(v.vendor, 'unresolved.json', buf, { url });
    } catch (e) { console.log(`${v.vendor}: open list not read: ${e.message}`); }
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthKey = (year, monthIndex) => `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
const parsed = new Map();
const readJson = (r) => { if (!parsed.has(r.path)) { let j = null; try { j = JSON.parse(archive.read(r)); } catch { /* unreadable copy */ } parsed.set(r.path, j); } return parsed.get(r.path); };

// How far back the record is complete: the oldest month, counting back from the newest with no gap, for which every
// incident the provider's history page lists is held. A provider's stated coverage is never taken on trust.
// The hourly read only walks the newest page, so an older month was last listed by a copy read some months ago:
// the last copy of each page read in each calendar month is looked at, and for each month the newest list wins.
function heldBackTo(recs, copies) {
  const have = new Set(recs.filter((x) => x.name.startsWith('incident-')).map((x) => x.name.slice(9, -5)));
  const lastInMonth = new Map();
  for (const r of copies.filter((x) => x.name.startsWith('history-page-'))) lastInMonth.set(`${r.name}|${r.fetched_at.slice(0, 7)}`, r);
  const months = new Map();
  for (const r of lastInMonth.values()) {
    for (const m of readJson(r)?.months || []) {
      const mi = MONTHS.indexOf(m.name);
      if (mi < 0) continue;
      const k = monthKey(m.year, mi);
      if (!months.has(k) || months.get(k).seen < r.fetched_at) months.set(k, { seen: r.fetched_at, codes: (m.incidents || []).map((i) => i.code) });
    }
  }
  const keys = [...months.keys()].sort();
  if (!keys.length) return null;
  let [y, m] = keys[keys.length - 1].split('-').map(Number);
  let from = null;
  for (;;) {
    const k = monthKey(y, m - 1);
    if (!months.has(k) || months.get(k).codes.some((c) => !have.has(c))) break;
    from = k;
    m -= 1; if (m < 1) { m = 12; y -= 1; }
  }
  return from ? `${from}-01T00:00:00.000Z` : null;
}

const { latest, checked, all } = readIndex();
const byVendor = new Map();
for (const r of latest.values()) { if (!byVendor.has(r.vendor)) byVendor.set(r.vendor, []); byVendor.get(r.vendor).push(r); }
const earliest = (incidents) => incidents.map((i) => i.start).filter(Boolean).sort()[0] || null;

for (const v of [...ALL_SOURCES, ...STATUS_ONLY].filter(want)) {
  if (NOT_KEPT[v.vendor]) continue;
  const recs = byVendor.get(v.vendor) || [];
  if (!recs.length) { console.log(`${v.vendor}: nothing archived`); continue; }
  const prev = readStatus(v.vendor);
  try {
    let incidents = [];
    let recordFrom = null;
    let claimedFrom = null;
    if (v.source === 'statuspage') {
      const codeOf = new Map();
      for (const r of recs.filter((x) => x.name.startsWith('incident-'))) {
        try { const ev = statuspageEvent(v, JSON.parse(archive.read(r)), r.sha256, r.fetched_at); incidents.push(ev); codeOf.set(ev.id, r.name.slice(9, -5)); } catch (e) { console.error(`${v.vendor}: ${r.name} unreadable: ${e.message}`); }
      }
      // An incident with no end: was it still listed as open at a later read, or had the page stopped listing it?
      const copies = all.get(v.vendor) || [];
      const openLists = copies.filter((r) => r.name === 'unresolved.json');
      const lastOpen = openLists.length ? openLists[openLists.length - 1] : null;
      const lastOpenIds = lastOpen ? new Set((readJson(lastOpen)?.incidents || []).map((i) => String(i.id))) : null;
      for (const ev of incidents) {
        if (!ev.start || ev.end) continue;
        if (lastOpenIds && lastOpenIds.has(ev.id)) { if (lastOpen.fetched_at > ev.read_at) ev.read_at = lastOpen.fetched_at; continue; }
        const code = codeOf.get(ev.id);
        const month = ev.start.slice(0, 7);
        for (const r of copies) {
          if (r.fetched_at <= ev.read_at) continue;
          const j = readJson(r);
          if (!j) continue;
          let gone = false;
          if (r.name === 'unresolved.json') gone = !(j.incidents || []).some((i) => String(i.id) === ev.id);
          else {
            const m = (j.months || []).find((x) => monthKey(x.year, MONTHS.indexOf(x.name)) === month);
            gone = Boolean(m) && !(m.incidents || []).some((i) => i.code === code);
          }
          // the provider gave no end, and its page no longer lists the incident: it is not carried as open past this read
          if (gone) { ev.gone_by = r.fetched_at; break; }
        }
      }
      // where the walk through the provider's history page began: the credit engine's own mark, or this script's first full fetch
      let held = null;
      try { held = readIncidents(v.vendor).coverage_from || null; } catch { /* a status-only provider has no engine file */ }
      const claimed = held || collectedFrom.get(v.vendor) || prev?.claimed_from || prev?.record_from || null;
      const complete = heldBackTo(recs, all.get(v.vendor) || []);
      claimedFrom = claimed ? new Date(claimed).toISOString() : null;
      // the later of the two: where the collection says it began, and where the archive proves it is complete
      recordFrom = complete && claimedFrom ? (complete > claimedFrom ? complete : claimedFrom) : complete || claimedFrom || earliest(incidents);
    } else if (v.source === 'aws') {
      const r = recs.find((x) => x.name === 'historyevents.json.gz');
      let b = archive.read(r); if (b[0] === 0x1f) b = zlib.gunzipSync(b);
      incidents = awsEvents(v, JSON.parse(b.toString('utf8').replace(/^\uFEFF/, '')), r.sha256, r.fetched_at);
      // events AWS has since dropped from its feed stay in the record: keep any earlier ones already held
      const have = new Set(incidents.map((i) => i.id));
      for (const old of prev?.incidents || []) if (!have.has(old.id)) incidents.push(old);
      recordFrom = earliest(incidents);
    } else if (v.source === 'gcp') {
      const r = recs.find((x) => x.name === 'incidents.json');
      incidents = JSON.parse(archive.read(r)).map((x) => gcpEvent(v, x, r.sha256, r.fetched_at));
      const have = new Set(incidents.map((i) => i.id));
      for (const old of prev?.incidents || []) if (!have.has(old.id)) incidents.push(old);
      recordFrom = earliest(incidents);
    } else if (v.source === 'azure') {
      const pages = recs.filter((x) => x.name.startsWith('pir-page-')).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
        .map((r) => ({ html: archive.read(r).toString('utf8'), sha256: r.sha256 }));
      incidents = azureEvents(v, pages);
      recordFrom = earliest(incidents);
    }
    incidents.sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    writeStatus(v.vendor, {
      name: v.name, source: v.source, status_page: v.host ? `https://${v.host}` : STATUS_PAGE[v.source],
      checked_at: checked.get(v.vendor) || null, record_from: recordFrom, ...(claimedFrom ? { claimed_from: claimedFrom } : {}), incidents,
    });
    const open = incidents.filter((i) => i.start && !i.end && !i.scheduled && !i.gone_by).length;
    console.log(`${v.vendor}: ${incidents.length} incidents in the record from ${String(recordFrom).slice(0, 10)}, ${open} open, last read ${checked.get(v.vendor)}`);
  } catch (e) {
    failed++;
    console.log(`${v.vendor}: BUILD FAILED ${e.message}`);
  }
}
process.exitCode = failed ? 1 : 0;
