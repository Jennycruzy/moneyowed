// SLA texts. Two modes:
//   node scripts/sla-sync.js --from-raw   rebuild data/sla/*.txt from the saved raw pages (data/sla/raw)
//   node scripts/sla-sync.js --check      fetch every page now; if its text differs, the new text replaces the old one
//                                         (old kept in data/sla/history/). A card whose quotes are all still in the new
//                                         text is pinned to it; a card with a missing quote stops with TERMS_CHANGED
//                                         until it is re-checked by hand.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { toText } from '../src/slatext.js';
import { fetchRaw } from '../src/archive.js';
import { repinCards } from '../src/cards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.MONEYOWED_DATA || path.join(ROOT, 'data'), 'sla');
const sources = JSON.parse(fs.readFileSync(path.join(ROOT, 'cards', '_sources.json'), 'utf8'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const mode = process.argv[2];

// The Internet Archive answers 429 when asked too often: space the calls out and wait longer after each refusal.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARCHIVE_WAITS = (process.env.MONEYOWED_ARCHIVE_WAITS || '30000,90000,180000').split(',').map(Number);
let lastArchiveCall = 0;
async function fromArchive(url, opts) {
  for (let i = 0; ; i++) {
    const gap = 5000 - (Date.now() - lastArchiveCall);
    if (gap > 0 && !process.env.MONEYOWED_ARCHIVE_WAITS) await sleep(gap);
    lastArchiveCall = Date.now();
    try { return await fetchRaw(url, opts); }
    catch (e) {
      if (!/HTTP 429/.test(e.message) || i >= ARCHIVE_WAITS.length) throw Object.assign(e, { busy: /HTTP 429/.test(e.message) });
      console.log(`wait     archive busy (429); trying again in ${Math.round(ARCHIVE_WAITS[i] / 1000)} s`);
      await sleep(ARCHIVE_WAITS[i]);
    }
  }
}
async function latestArchive(url, opts) {
  const r = JSON.parse(await fromArchive(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`));
  const c = r.archived_snapshots && r.archived_snapshots.closest;
  if (!c) throw new Error('no archive copy');
  return fromArchive(`http://web.archive.org/web/${c.timestamp}id_/${url}`, opts);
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
  try {
    let raw;
    if (mode === '--from-raw') {
      const base = file.replace(/\.txt$/, '');
      const rp = path.join(DATA, 'raw', `${base}.${src.kind === 'docx' ? 'docx' : 'html'}`);
      raw = fs.readFileSync(rp);
    } else if (mode === '--check') {
      const headers = { 'user-agent': 'Mozilla/5.0 (compatible; moneyowed SLA watch)' };
      if (src.via === 'archive') raw = await latestArchive(src.url, { headers });
      else {
        try { raw = await fetchRaw(src.url, { headers }); }
        catch (e) { console.log(`note     ${file}: live page failed (${e.message}); reading the archive copy`); raw = await latestArchive(src.url, { headers }); }
      }
    } else { console.error('usage: --from-raw | --check'); process.exit(2); }
    const text = toText(raw, src.kind);
    if (text.length < 2000) throw new Error(`extracted text too short (${text.length} chars): page may have changed format`);
    const prev = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
    if (mode === '--check') { checked[file] = new Date().toISOString(); delete (checked._unread_since || {})[file]; }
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
