// SLA texts. Two modes:
//   node scripts/sla-sync.js --from-raw   rebuild data/sla/*.txt from the saved raw pages (data/sla/raw)
//   node scripts/sla-sync.js --check      fetch every page now; if its text differs, the new text replaces the old one
//                                         (old kept in data/sla/history/). A card whose quotes are all still in the new
//                                         text is pinned to it; a card with a missing quote stops with TERMS_CHANGED
//                                         until it is re-checked by hand.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { fileURLToPath } from 'node:url';
import { toText } from '../src/slatext.js';
import { fetchRaw } from '../src/archive.js';
import { repinCards } from '../src/cards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.MONEYOWED_DATA || path.join(ROOT, 'data'), 'sla');
const sources = JSON.parse(fs.readFileSync(path.join(ROOT, 'cards', '_sources.json'), 'utf8'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const mode = process.argv[2];

// The Internet Archive answers 429 to Node's fetch whatever its rate, and 429 or 5xx to anyone when it is busy: ask it
// with a plain request, space the calls out, and wait longer after each refusal.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARCHIVE = process.env.MONEYOWED_ARCHIVE || 'https://web.archive.org';
const ARCHIVE_WAITS = (process.env.MONEYOWED_ARCHIVE_WAITS || '30000,90000,180000').split(',').map(Number);
let lastArchiveCall = 0;
let copyRead = null;   // timestamp of the archive copy fetched for the current page
function plainGet(url, hops = 3) {
  return new Promise((resolve, reject) => {
    const req = (url.startsWith('http:') ? http : https).get(url, { headers: { 'user-agent': 'moneyowed-sla-watch/1.0', accept: '*/*' }, signal: AbortSignal.timeout(45000) }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops > 0) { res.resume(); return resolve(plainGet(new URL(res.headers.location, url).href, hops - 1)); }
      if (res.statusCode !== 200) { res.resume(); return reject(Object.assign(new Error(`HTTP ${res.statusCode} for ${url}`), { status: res.statusCode })); }
      const parts = [];
      res.on('data', (d) => parts.push(d));
      res.on('end', () => resolve(Buffer.concat(parts)));
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}
async function fromArchive(url, { listed = false } = {}) {
  for (let i = 0; ; i++) {
    const gap = 5000 - (Date.now() - lastArchiveCall);
    if (gap > 0 && !process.env.MONEYOWED_ARCHIVE_WAITS) await sleep(gap);
    lastArchiveCall = Date.now();
    try { return await plainGet(url); }
    catch (e) {
      const busy = !e.status || e.status === 429 || e.status >= 500 || (listed && e.status === 404);   // a copy in the index can still 404 for a while
      if (!busy || i >= ARCHIVE_WAITS.length) throw e;
      console.log(`wait     archive busy (${e.status || e.message}); trying again in ${Math.round(ARCHIVE_WAITS[i] / 1000)} s`);
      await sleep(ARCHIVE_WAITS[i]);
    }
  }
}
// The newest good copy the archive holds. When it is the copy we already read, the text we hold is that copy: null.
async function latestArchive(url, file) {
  const index = await fromArchive(`${ARCHIVE}/cdx/search/cdx?url=${encodeURIComponent(url)}&fl=timestamp&filter=statuscode:200&limit=-1`);
  const ts = index.toString().trim().split('\n').pop();
  if (!/^\d{14}$/.test(ts)) throw new Error('no archive copy');
  if (checked._copies?.[file] === ts && fs.existsSync(path.join(DATA, file))) { console.log(`archive  ${file}: nothing newer than the copy we read, ${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`); return null; }
  const raw = await fromArchive(`${ARCHIVE}/web/${ts}id_/${url}`, { listed: true });
  console.log(`archive  ${file}: copy of ${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`);
  copyRead = ts;
  return raw;
}

// When each page was last read. A page that cannot be read today keeps the text we hold; the run fails only when a
// page has gone unread for longer than STALE_DAYS (counted from its last good read, or from the first failed night when
// none is on record), so one busy night does not look like a broken check.
const STALE_DAYS = 7;
const CHECKED = path.join(DATA, '_checked.json');
const checked = fs.existsSync(CHECKED) ? JSON.parse(fs.readFileSync(CHECKED, 'utf8')) : {};

let changed = 0, failed = 0, unread = 0;
for (const [file, src] of Object.entries(sources)) {
  if (file.startsWith('_')) continue;
  const out = path.join(DATA, file);
  copyRead = null;
  try {
    let raw;
    if (mode === '--from-raw') {
      const base = file.replace(/\.txt$/, '');
      const rp = path.join(DATA, 'raw', `${base}.${src.kind === 'docx' ? 'docx' : 'html'}`);
      raw = fs.readFileSync(rp);
    } else if (mode === '--check') {
      const headers = { 'user-agent': 'Mozilla/5.0 (compatible; moneyowed SLA watch)' };
      if (src.via === 'archive') raw = await latestArchive(src.url, file);
      else {
        try { raw = await fetchRaw(src.url, { headers }); }
        catch (e) { console.log(`note     ${file}: live page failed (${e.message}); reading the archive copy`); raw = await latestArchive(src.url, file); }
      }
    } else { console.error('usage: --from-raw | --check'); process.exit(2); }
    const seen = () => {
      checked[file] = new Date().toISOString(); delete (checked._unread_since || {})[file];
      if (raw && copyRead) checked._copies = { ...checked._copies, [file]: copyRead };
      else if (raw) delete (checked._copies || {})[file];   // read live: the text we hold is no longer that copy
    };
    if (raw === null) { seen(); continue; }
    const text = toText(raw, src.kind);
    if (text.length < 2000) throw new Error(`extracted text too short (${text.length} chars): page may have changed format`);
    const prev = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
    if (mode === '--check') seen();
    if (prev === text) { console.log(`same     ${file} ${sha(text).slice(0, 12)}`); continue; }
    if (prev !== null && mode === '--check') {
      fs.mkdirSync(path.join(DATA, 'history'), { recursive: true });
      fs.writeFileSync(path.join(DATA, 'history', `${file}.${new Date().toISOString().slice(0, 10)}.${sha(prev).slice(0, 8)}`), prev);
    }
    fs.writeFileSync(out, text);
    changed++;
    console.log(`${prev === null ? 'new     ' : 'CHANGED '} ${file} ${sha(text).slice(0, 12)} (${text.length} chars)`);
  } catch (e) {
    if (mode === '--check') { checked._unread_since = checked._unread_since || {}; checked._unread_since[file] ||= new Date().toISOString(); }
    const last = checked[file] ? new Date(checked[file]) : null;
    const since = last || (checked._unread_since?.[file] ? new Date(checked._unread_since[file]) : null);
    const days = since ? (Date.now() - since) / 86400000 : Infinity;
    if (mode === '--check' && fs.existsSync(out) && days <= STALE_DAYS) {
      unread++;
      console.log(`UNREAD   ${file}: ${e.message}; keeping the text we hold (${last ? `last read ${last.toISOString().slice(0, 10)}` : `unreadable since ${since.toISOString().slice(0, 10)}`}), will try again next run`);
    } else { failed++; console.log(`FAILED   ${file}: ${e.message}${last ? ` (unread for ${Math.floor(days)} days)` : ''}`); }
  }
}
if (mode === '--check') fs.writeFileSync(CHECKED, JSON.stringify(checked, null, 1) + '\n');
console.log(`${changed} changed, ${unread} unread today, ${failed} failed`);
// pin cards whose quotes all survived the change; the others stay stopped
for (const r of repinCards(DATA)) console.log(r.repinned ? `repinned ${r.vendor}: every quoted term is still in the new text` : `STOPPED  ${r.vendor}: ${r.why}`);
process.exitCode = failed ? 1 : 0;
