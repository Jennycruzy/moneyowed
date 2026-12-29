// Is this name, wallet, ship or identity number on an official sanctions list? The US (OFAC SDN and non-SDN), EU, UN and UK
// lists, each read from its own publisher once a day. Names are compared across word order, spelling and transliteration; a
// birth date or country in the question is held against the entry. A name match is a reason to review, never proof of
// identity; "no match" is said only for the lists that were read, with their dates.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.env.MONEYOWED_DATA || path.join(import.meta.dirname, '..', 'data'), 'sanctions');
export const LISTS = [['ofac', /\b[Oo][Ff][Aa][Cc]\b|\bSDN\b|\bUSA?\b|\bU\.S\.|\bUnited States\b|\bAmerican\b/, 'US OFAC (SDN and non-SDN)'], ['eu', /\bEU\b|\bEuropean\s+Union/, 'EU consolidated'], ['un', /\bUN(?:SC)?\b|\bUnited\s+Nations|\bSecurity Council\b/, 'UN Security Council'], ['uk', /\bUK\b|\bOFSI\b|\bHMT\b|\bUnited\s+Kingdom|\bBritish\s+sanctions/, 'UK']];
const LEGAL = new Set('incorporated inc corporation corp company co limited ltd plc llc llp lp gmbh ag kg se sa sas sarl srl spa bv nv ab as asa oy oyj aps pty pte pvt private public joint stock open closed ojsc oao pjsc pao cjsc zao jsc ao ooo fze fzco fzc dmcc sdn bhd the and of for de la el al'.split(' '));
const LONG = [...LEGAL].filter((w) => w.length > 5);
const TITLE = /\b(?:mr|mrs|ms|miss|dr|prof|sir|haji|hajji|sheikh|shaykh|mullah|general|gen|col|colonel)\b\.?/gi;

export const fold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/æ/g, 'ae').replace(/ı/g, 'i').replace(/&/g, ' and ').replace(/['’`´ʿʾ.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', ё: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'i', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const latin = (s) => fold(String(s || '').toLowerCase().replace(/[а-яёєіїґ]/g, (c) => CYR[c] ?? c));
// one key for the usual ways of writing the same sound: Yevgeny / Evgenii / Evgeniy, Mohammed / Muhamad, Khalid / Haled
const key = (w) => w.replace(/^(?:ye|je|ie)/, 'e').replace(/^w/, 'v').replace(/c(?=[eiy])/g, 's').replace(/shch|sch/g, 'sh').replace(/ph/g, 'f').replace(/kh|gh|h/g, 'h').replace(/ck|q|c(?!h)/g, 'k').replace(/x/g, 'ks').replace(/ou|oo|w|u/g, 'o').replace(/ei|ai|ay|ey/g, 'e').replace(/(?:iy|yi|ii|ij|yy|y|j)/g, 'i').replace(/dzh|dj/g, 'j').replace(/v$/, 'f').replace(/ff$/, 'f').replace(/a?h$/, 'a').replace(/(.)\1+/g, '$1').replace(/ie/g, 'e');
const vowelless = (k) => k[0] + k.slice(1).replace(/[aeio]/g, '');

// letters to add, drop, change or swap to get from one word to the other; stops counting past the limit
export function apart(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return 99; let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let low = i; for (let k = 1; k <= b.length; k++) { let v = Math.min(p[k] + 1, c[k - 1] + 1, p[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) v = Math.min(v, p2[k - 2] + 1); c[k] = v; if (v < low) low = v; } if (low > max) return 99; p2 = p; p = c; }
  return p[b.length];
}
// how alike two words are; 0 when they are different words
const patron = (w) => /(?:[oe]vich|[oe]vych|[oe]vna|ichna)$/.test(w);      // "Petrovich" is a father's name, "Petrov" a surname
export function wordLike(a, b, ka = key(a), kb = key(b)) {
  if (a === b) return 1; if (/\d/.test(a + b) || patron(a) !== patron(b) && apart(a, b, 1) > 1) return 0; if (ka === kb && ka.length > 1) return 0.97; if (Math.min(a.length, b.length) < 3) return 0;
  const short = Math.min(a.length, b.length), room = short >= 8 ? 2 : short >= 5 ? 1 : 0; if (!room) return 0;
  const d = Math.min(apart(a, b, room), apart(ka, kb, Math.min(room, kb.length > 7 ? 2 : 1))); return d > room ? 0 : d === 1 ? 0.92 : 0.87;
}

const words = (name, person) => { const all = latin(person ? String(name).replace(TITLE, ' ') : name).split(' ').filter(Boolean), kept = all.filter((w) => !LEGAL.has(w) && (w.length > 1 || /\d/.test(w))); return kept.length ? kept : all; };
const sorted = (w) => w.map((x) => key(x)).sort().join(' ');
let held = null;
export function index(entries, meta = {}) {
  const names = [], post = new Map(), ids = new Map(), whole = new Map(), joined = new Map();
  entries.forEach((e, i) => { for (const [xs, weak] of [[e.n, 0], [e.w, 1]]) for (const n of xs) { const w = words(n, e.t === 'individual'); if (!w.length) continue; const at = names.push([i, w, weak, n]) - 1; if (!weak) { const k = sorted(w); if (!whole.has(k)) whole.set(k, []); whole.get(k).push(at); if (w.length > 1 && w.length < 4 && e.t !== 'individual') { const j = w.join(''); if (!joined.has(j)) joined.set(j, []); joined.get(j).push(at); } } for (const x of new Set(w)) { if (!post.has(x)) post.set(x, []); post.get(x).push(at); } } for (const x of e.x) { const k = x.toLowerCase(); if (!ids.has(k)) ids.set(k, []); ids.get(k).push(i); } });
  // words are kept by the first sound of their key, so a name is compared with a small part of the lists' words
  const vocab = new Map(); for (const w of post.keys()) { const k = key(w), c = k[0] || w[0]; if (!vocab.has(c)) vocab.set(c, []); vocab.get(c).push([w, k]); }
  return { entries, names, post, ids, whole, joined, meta, vocab };
}
export function load(dir = DIR) {
  const files = LISTS.map(([k]) => path.join(dir, `screen-${k}.jsonl`)), stamp = files.map((f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0)).join();
  if (held?.stamp === stamp) return held; const entries = [], meta = {};
  LISTS.forEach(([k], i) => { if (!fs.existsSync(files[i])) return; const rows = fs.readFileSync(files[i], 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); for (const r of rows) { r.k = k; entries.push(r); } const m = files[i].replace('.jsonl', '.json'), inf = fs.existsSync(m) ? JSON.parse(fs.readFileSync(m, 'utf8')) : {}; meta[k] = { read: (inf.read_at || new Date(fs.statSync(files[i]).mtimeMs).toISOString()).slice(0, 10), entries: rows.length }; });
  return (held = { ...index(entries, meta), stamp });
}

const LATIN = /^[\u0000-\u024F\u2010-\u201F]+$/;
// the surname, where the list marks it: "PUTIN, Vladimir" or "Vladimir PUTIN"
const patronOnly = (w, used) => ![...used].some((b) => !patron(w[b]));
const surname = (n) => { const m = /^([^,]+),/.exec(n); if (m) return words(m[1], true); if (n === n.toUpperCase()) return []; return latin(n.split(/\s+/).filter((w) => w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase()).join(' ')).split(' ').filter(Boolean); };
// the best entries for a name: every word of the shorter side must find a partner, and extra words cost a little
export function search(ix, name, { person = null } = {}) {
  let q = words(name, person !== false); if (!q.length) return [];
  if (person !== true && q.length > 1) { const kept = q.filter((w) => w.length < 6 || !LONG.some((x) => apart(w, x, 1) <= 1)); if (kept.length) q = kept; }      /* "Corporaton" is still only a company ending */
 const like = q.map((w) => { const m = new Map(), look = (x, cost) => { const k = key(x); for (const [v, kv] of ix.vocab.get(k[0] || x[0]) || []) { const s = wordLike(x, v, k, kv) * cost; if (s > (m.get(v) || 0)) m.set(v, s); } }; look(w, 1); if (/^[ae]l./.test(w) && w.length > 5) look(w.slice(2), 0.96); return m; }), seen = new Map();
  for (const m of like) for (const v of m.keys()) for (const at of ix.post.get(v)) seen.set(at, 1);
  for (const at of [...(ix.post.get(q.join('')) || []), ...(ix.joined.get(q.join('')) || [])]) seen.set(at, 1);
  // "Al Qaida" and "Alqaeda", "Wag ner" and "Wagner": the words run together are compared too
  const run = q.join(''), best = new Map(), size = (w) => Math.max(2, w.length);
  for (const at of seen.keys()) {
    const [i, w, weak, said] = ix.names[at], used = new Set(); let got = 0, all = 0, hit = 0;
    for (let a = 0; a < q.length; a++) { let s = 0, k = -1; for (let b = 0; b < w.length; b++) if (!used.has(b)) { const v = like[a].get(w[b]) || 0; if (v > s) { s = v; k = b; } } all += size(q[a]); if (k >= 0) { used.add(k); got += s * size(q[a]); hit++; } }
    const cover = got / all, left = w.filter((_, b) => !used.has(b)), e = ix.entries[i], human = e.t === 'individual';
    let s = cover * (left.length ? Math.max(human ? 0.86 : 0.6, 1 - (human ? 0.05 : 0.14) * left.length) : 1);
    if (hit < 2 && Math.max(q.length, w.length) > 1) s = Math.min(s, 0.7);      // one shared word is not a name
    if (human && hit < q.length && q.length > 2 && hit >= 2) s = Math.max(s, cover * 0.95);
    if (human && q.length > 2 && hit === q.length - 1 && !patronOnly(w, used)) s = Math.max(s, 0.86 - 0.01 * left.length);      // first name and surname fit, the third word does not
    if (human && q.length > 1) { const sur = surname(said); if (sur.length && !w.some((x, b) => used.has(b) && sur.includes(x))) s = Math.min(s, 0.8); }      // the first names agree, the surname does not
    // one word is a thin name: a company of one word must be spelled the same, or one letter off when long
    if (q.length === 1 && human && s < 0.97) s = Math.min(s, 0.7);
    if (q.length === 1 && !human && s < 0.97 && !(left.length === 0 && q[0].length >= 6 && apart(q[0], w[0], 1) <= 1)) s = Math.min(s, 0.7);
    // "Hamas" is listed as "Hamas including Izz al-Din al-Qassam Brigades": the listed name begins with the one asked
    if (!human && left.length && run.length >= 5 && q.every((x, k) => x === w[k] || x.length > 7 && wordLike(x, w[k] || '') > 0)) s = Math.max(s, 0.85);
    if (w.join('') === run) s = Math.max(s, 0.98); if (weak) s *= 0.95;
    s = Math.round(s * 1000) / 1000; const was = best.get(i); if (s >= 0.7 && (s > (was?.score || 0) || s === was.score && !LATIN.test(was.on) && LATIN.test(said))) best.set(i, { entry: e, score: s, on: said, weak: !!weak, exact: !left.length && got === all, whole: got === all });
  }
  return [...best.values()].sort((a, b) => b.score - a.score || (b.entry.n[0] === b.on) - (a.entry.n[0] === a.on));
}

// one party, several spellings: "Hezbollah" on one list is "Hizballah" on another. The names an entry itself lists are looked
// up on the lists that gave nothing, so a party is never called absent from a list that holds it under another spelling.
export function follow(ix, hits) {
  const done = new Set(hits.map((h) => h.entry.k)), out = [];
  for (const h of hits.slice(0, 6)) for (const n of h.entry.n) { const w = words(n, h.entry.t === 'individual'); if (w.length < 2 && !(w[0]?.length > 4)) continue;
    for (const at of ix.whole.get(sorted(w)) || []) { const e = ix.entries[ix.names[at][0]]; if (done.has(e.k) || (e.t === 'individual') !== (h.entry.t === 'individual') || h.entry.b.length && e.b.length && !e.b.some((b) => h.entry.b.some((c) => c.slice(0, 4) === b.slice(0, 4)))) continue; done.add(e.k); out.push({ entry: e, score: h.score, on: ix.names[at][3], via: h }); } }
  // still silent lists get a closer look with the entry's fuller names, a few at most
  for (const h of hits.slice(0, 2)) for (const n of h.entry.n.filter((x) => LATIN.test(x) && words(x, h.entry.t === 'individual').length > 1).slice(0, 5)) { if (done.size === LISTS.length) break;
    for (const x of search(ix, n, { person: h.entry.t === 'individual' })) if (!done.has(x.entry.k) && x.score >= 0.95 && x.whole && (x.entry.t === 'individual') === (h.entry.t === 'individual') && (!h.entry.b.length || !x.entry.b.length || x.entry.b.some((b) => h.entry.b.some((c) => c.slice(0, 4) === b.slice(0, 4))))) { done.add(x.entry.k); out.push({ ...x, score: h.score, via: h }); } }
  return out;
}

// ---- what the question gives beside the name
const LAND = Object.entries({ Russia: 'russian?', Iran: 'iran(?:ian)?', Cyprus: 'cypr(?:us|iot)', Syria: 'syrian?', Ukraine: 'ukrain(?:e|ian)', Belarus: 'belarus(?:ian)?', China: 'chin(?:a|ese)', 'North Korea': 'north korean?|dprk', 'South Korea': 'south korean?', Cuba: 'cuban?', Venezuela: 'venezuelan?', Iraq: 'iraqi?', Afghanistan: 'afghan(?:istan)?', Pakistan: 'pakistani?', Lebanon: 'leban(?:on|ese)', Turkey: 'turk(?:ey|ish|iye)', Yemen: 'yemeni?', Libya: 'libyan?', Somalia: 'somalia?n?', Sudan: 'sudan(?:ese)?', Myanmar: 'myanmar|burm(?:a|ese)', Mexico: 'mexic(?:o|an)', Colombia: 'colombian?', Germany: 'german(?:y)?', France: 'fr(?:ance|ench)', Italy: 'ital(?:y|ian)', Spain: 'spa(?:in|nish)', 'United Kingdom': 'united kingdom|british|england|scotland', 'United States': 'united states|american|usa', 'United Arab Emirates': 'united arab emirates|uae|emirati|dubai', 'Saudi Arabia': 'saudi(?: arabian?)?', Egypt: 'egypt(?:ian)?', India: 'indian?', Serbia: 'serbian?', Israel: 'israeli?', Qatar: 'qatari?', Kuwait: 'kuwaiti?', Switzerland: 'switzerland|swiss', Austria: 'austrian?', Latvia: 'latvian?', Estonia: 'estonian?', Lithuania: 'lithuanian?', Poland: 'pol(?:and|ish)', Bulgaria: 'bulgarian?', Kazakhstan: 'kazakh(?:stan)?', Georgia: 'georgian?', Armenia: 'armenian?', Azerbaijan: 'azerbaijani?', Nigeria: 'nigerian?', Kenya: 'kenyan?', Zimbabwe: 'zimbabwean?', Nicaragua: 'nicaraguan?', Canada: 'canad(?:a|ian)', Australia: 'australian?', Brazil: 'brazil(?:ian)?', Japan: 'japan(?:ese)?', Singapore: 'singapore(?:an)?', Malaysia: 'malaysian?', Indonesia: 'indonesian?', Netherlands: 'netherlands|dutch', Greece: 'gree(?:ce|k)', Malta: 'malt(?:a|ese)', Panama: 'panama(?:nian)?', Ireland: 'ir(?:eland|ish)', Moldova: 'moldovan?', Tunisia: 'tunisian?', Morocco: 'morocc(?:o|an)', Algeria: 'algerian?', Jordan: 'jordan(?:ian)?' }).map(([n, re]) => [n, new RegExp(`\\b(?:${re})\\b`, 'i')]);
const landsIn = (t) => LAND.filter(([, re]) => re.test(t)).map(([n]) => n);
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function bornIn(t) {
  const M = `(?:${MON.join('|')})[a-z]*`, D = `(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+${M}\\.?,?\\s+\\d{4}|${M}\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{4}|(?:c(?:irca|a\\.?)\\s*)?(?:19|20)\\d{2})`, m = new RegExp(`\\b(?:DOB|D\\.O\\.B\\.?|born(?:\\s+(?:on|in))?|date\\s+of\\s+birth|birth\\s*(?:date|year)|year\\s+of\\s+birth|YOB)\\b\\s*(?:is|of|:|=)?\\s*(?:in\\s+|on\\s+)?${D}`, 'i').exec(t); if (!m) return null; const s = m[1]; let x;
  if (/^\d{4}-/.test(s)) return s; if ((x = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s))) return +x[2] > 12 ? `${x[3]}-${x[1].padStart(2, '0')}-${x[2].padStart(2, '0')}` : +x[1] > 12 ? `${x[3]}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}` : x[3];
  const y = /\d{4}/.exec(s)[0], mo = MON.findIndex((k) => s.toLowerCase().includes(k)), d = mo < 0 ? null : /\b(\d{1,2})(?!\d)/.exec(s.replace(y, '')); return d ? `${y}-${String(mo + 1).padStart(2, '0')}-${d[1].padStart(2, '0')}` : y;
}
const WALLET = /\b(0x[a-fA-F0-9]{40}|bc1[a-z0-9]{25,87}|T[1-9A-HJ-NP-Za-km-z]{33}|[13][1-9A-HJ-NP-Za-km-z]{25,34}|[48][0-9AB][1-9A-HJ-NP-Za-km-z]{93})\b/g;
const tidy = (s) => String(s || '').replace(/^[\s"'“”‘’(]+|[\s"'“”‘’),.;:?]+$/g, '').replace(/\s*(?:,|\(|;|\||\s-\s)\s*(?:DOB|D\.O\.B|born|date of birth|YOB|POB|nationality|national|citizen|passport|country|from|resident|based|registered|LEI|IMO|an?\s|the\s|aka|a\.k\.a)\b.*$/i, '').replace(/,\s*(?=[A-Z][a-z]+\s*$)(.*)$/, (m, x) => (landsIn(x).length ? '' : m)).replace(/\s*\((?:[^)]*)\)\s*$/, '').trim();
export function readAsk(q = {}) {
  const text = String(q.question || q.query || q.prompt || '').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 5000), given = String(q.name || '').replace(/\s+/g, ' ').trim().slice(0, 600), t = `${given} ${text}`; let names = [];
  if (given && !/^(?:n\/?a|none|null|unknown)$/i.test(given)) names = given.split(/\s*[;\n|]\s*|\s*,?\s+(?:and|&)\s+(?=[A-Z][\w'’-]+\s+[A-Z])/).length > 1 && /\b(?:each|both|names|these|following|respectively|either|any of)\b/i.test(text) ? given.split(/\s*[;\n|]\s*|\s*,?\s+(?:and|&)\s+(?=[A-Z])/) : [given];
  // a list of names in one field is several people, never one long name: "Sinopec, Sovcomflot, Maersk"
  names = names.flatMap((n) => { const parts = n.split(/\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+(?=\p{Lu})/u).filter(Boolean), many = /\b(?:any of|which of|these|those|following|each|both|all of|names|entities|companies|vendors|suppliers|are)\b/i.test(text); return parts.length > 1 && !parts.some((x) => words(x, false).length === 0 || LEGAL.has(fold(x).split(' ')[0]) || /\b(?:DOB|born|IMO|passport|national|\d{4})\b/i.test(x)) && landsIn(parts.at(-1)).length === 0 && (many && (parts.length > 2 || !/^[\p{L}'’-]+, [\p{L}'’ -]+$/u.test(n)) || parts.length > 3) ? parts : [n]; });
  if (names.length && !/\b(?:vs\.?|versus|hit|alert|entry|alias|a\.?k\.?a)\b/i.test(text)) { const quoted = [...text.matchAll(/(?<![\p{L}\d])["“‘']([^"”’'?]{3,80})["”’'](?=[\s,.;:?)]|$)/gu)].map((m) => m[1]).filter((x) => /^\p{Lu}/u.test(x)).map(tidy); if (quoted.length > 1 && quoted.length < 9 && names.every((n) => quoted.includes(tidy(n)))) names = quoted; }
  if (!names.length && !(t.match(WALLET) || []).length) { const quoted = [...text.matchAll(/["“‘']([^"”’']{3,120})["”’'](?=[\s,.;:?)]|$)/g)].map((m) => m[1]).filter((x) => /^[\p{Lu}\p{Lo}\d]/u.test(x)); names = quoted;
    if (!names.length) { const N = "([\\p{Lu}][\\p{L}\\d&.'’-]*(?:,?\\s+(?:(?:of|and|&|bin|ibn|al|el|de|van|von|der|la)\\s+)*[\\p{Lu}\\d(][\\p{L}\\d&.'’()-]*){0,8})", m = new RegExp(`\\b(?:[Ss]creen(?:ing)?|[Cc]heck(?:\\s+(?:whether|if))?|[Ii]s|[Aa]re|[Dd]oes|[Hh]as|[Ww]as|[Ww]hether|[Ii]f|[Ff]or|[Oo]n|[Aa]gainst|[Cc]ustomer|[Cc]ounterparty|[Vv]endor|[Ss]upplier|[Cc]ompany|[Vv]essel|[Ss]hip|[Nn]ame[d:]?)\\s+(?:out\\s+)?(?:the\\s+)?(?:(?:person|company|entity|individual|name|customer|vendor|vessel|bank|supplier|counterparty|tanker|ship)\\s+)?${N}`, 'gu'); names = [...text.matchAll(m)].map((x) => x[1].replace(/,?\s+(?:OFAC|EU|UN|UK|SDN)\b.*$/, '')).filter((x) => !/^(?:OFAC|EU|UN|UK|US|SDN|The|DOB|Consolidated|Sanctions?|European|United|Security)\b/.test(x)).slice(0, 1); } }
  const wallets = [...new Set(t.match(WALLET) || [])], imo = [...new Set([...t.matchAll(/\bIMO\s*(?:number|no\.?|#|:)?\s*(\d{7})\b/gi)].map((m) => m[1]))], docs = [...new Set([...t.matchAll(/\b(?:passport|tax\s+(?:id|number)|INN|registration\s+(?:number|no\.?)|national\s+id|LEI|SWIFT|BIC)\s*(?:number|no\.?|code|is|:|#)*\s*([A-Z0-9][A-Z0-9-]{5,24})\b/gi)].map((m) => m[1]).filter((x) => /\d{3}|^[A-Z]{8}(?:[A-Z0-9]{3})?$/.test(x)))];
  names = [...new Set(names.map(tidy))].filter((x) => x.length > 1 && !(x.match(WALLET) || []).length && !/^IMO\s*\d+$/i.test(x)).slice(0, 8);
  let about = text; for (const n of names) about = about.split(n).join(' ');
  const type = /\b(?:DOB|born|date of birth|passport|his|her|he|she|individual|person|national of|citizen|Mr|Mrs|Ms)\b/i.test(t) ? 'individual' : /\b(?:vessel|ship|tanker|IMO)\b/i.test(t) ? 'vessel' : /\b(?:LLC|Ltd|Limited|Inc|GmbH|AG|SA|NV|KG|SE|PLC|Group|Bank|PJSC|JSC|OOO|Corp|Company|S\.?A\.?|entity|company|supplier|vendor|counterparty)\b/i.test(t) ? 'entity' : null;
  return { text, names, wallets, imo, docs, born: bornIn(t), lands: names.length === 1 ? landsIn(about.replace(/\b(?:UK|US|EU|UN|United Kingdom|British|European)\s+(?:sanctions|consolidated|list|and|or)\b/gi, ' ').replace(/\bUnited (?:States|Kingdom)(?:'s)?\b(?=[^.;?]{0,20}\b(?:sanctions|list))/gi, ' ')) : [], type, asked: LISTS.filter(([, re]) => re.test(text.replace(new RegExp(names.map((n) => n.replace(/[^\w ]/g, '.')).join('|') || '$^', 'g'), ' '))).map(([k]) => k) };
}

// how the question's own facts sit beside an entry
function weigh(h, a) {
  const e = h.entry, out = { agree: [], differ: [], open: [] };
  if (a.born) { if (!e.b.length) out.open.push('the entry gives no birth date'); else { const y = a.born.slice(0, 4), full = a.born.length === 10, ok = e.b.some((b) => (full && b.length === 10 ? b === a.born : b.slice(0, 4) === y)), near = !ok && e.b.some((b) => Math.abs(+b.slice(0, 4) - +y) <= 1); (ok ? out.agree : near ? out.open : out.differ).push(`birth date ${a.born} against ${e.b.slice(0, 3).join(' or ')} on the list`); } }
  else if (e.t === 'individual' && e.b.length) out.open.push(`the list gives a birth date of ${e.b.slice(0, 3).join(' or ')}, to compare with your record`);
  if (a.lands.length && e.c.length) { const mine = landsIn(e.c.join(' | ').replace(/Democratic People's Republic of Korea|Korea, North/gi, 'North Korea')), ok = a.lands.some((l) => mine.includes(l)); if (mine.length) (ok ? out.agree : out.open).push(ok ? `country ${a.lands.filter((l) => mine.includes(l)).join(', ')} agrees` : `country ${a.lands.join(', ')} is not one the entry gives (${mine.slice(0, 4).join(', ')})`); }
  if (a.type === 'individual' && ['entity', 'vessel', 'aircraft'].includes(e.t) || a.type === 'entity' && e.t === 'individual') out.differ.push(`the entry is ${/^[aei]/.test(e.t) ? 'an' : 'a'} ${e.t}`);
  return out;
}
// the first spelling in Latin letters stands for the entry
const main = (e) => e.n.find((x) => LATIN.test(x)) || e.n[0];
const nice = (s) => (/^[^,]+, [^,]+$/.test(s) ? s.replace(/^([^,]+), (.+)$/, '$2 $1') : s), sayDay = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${+d.slice(8)} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : d);
const sayEntry = (e, h) => `${e.t === 'individual' ? nice(main(e)) : main(e)} on the ${e.l} (entry ${e.id}${e.p ? `, ${e.p.slice(0, 80)}` : ''}${e.t === 'vessel' && e.x.find((x) => /^IMO/.test(x)) ? `, ${e.x.find((x) => /^IMO/.test(x)).replace('IMO', 'IMO ')}` : ''}${e.d ? `, listed ${sayDay(e.d)}` : ''})${h && h.on !== main(e) && !main(e).includes(h.on) ? `, matched on the listed ${h.weak ? 'weak ' : ''}alias ${h.on}` : ''}`;

// an alert that brings both records: the customer's facts are held against the listed party's own, as the question gives them
export function alertCase(q) {
  const t = String(q.question || q.query || q.prompt || '').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim(); if (!/\b(?:false positive|true (?:match|positive|hit)|same person|alert|hit|potential match)\b|\bagainst\b[^.?]{0,80}\b(?:entry|record|listing)\b/i.test(t)) return null;
  const at = [...t.matchAll(/\b(?:DOB|D\.O\.B\.?|born|date of birth|birth date|YOB)\b/gi)].map((m) => m.index); if (at.length !== 2) return null;
  const a = bornIn(t.slice(at[0], at[1])), b = bornIn(t.slice(at[1])); if (!a || !b) return null;
  const n1 = t.slice(0, at[0]), n2 = t.slice(at[0], at[1]), name = (x) => tidy((/["“‘']([^"”’']{3,80})["”’'][^"“‘']*$/.exec(x) || [])[1] || (/((?:\p{Lu}[\p{L}'’-]+,?\s+){1,4}\p{Lu}[\p{L}'’-]+)[\s,(]*$/u.exec(x) || [])[1] || ''), x = name(n1), y = name(n2); if (!x || !y) return null;
  const e = { ...index([{ k: 'q', l: 'q', id: 'q', t: 'individual', n: [y], w: [], b: [], c: [], x: [] }]) }, like = search(e, x, { person: true })[0]?.score || 0, full = a.length === 10 && b.length === 10, same = full ? a === b : a.slice(0, 4) === b.slice(0, 4), gap = Math.abs(+a.slice(0, 4) - +b.slice(0, 4));
  const l1 = landsIn(n2.replace(y, ' ')), l2 = landsIn(t.slice(at[1])), land = l1.length && l2.length ? l1.some((c) => l2.includes(c)) : null, status = !same && (gap > 1 || like < 0.84) ? 'likely_false_positive' : same && like >= 0.84 && land !== false ? 'match' : 'possible_match';
  return { name: x, listed: y, like, status, say: `${status === 'likely_false_positive' ? 'LIKELY FALSE POSITIVE' : status === 'match' ? 'LIKELY A TRUE MATCH: escalate' : 'NOT SETTLED: escalate'} on the facts given. The names ${like >= 0.95 ? 'agree' : like >= 0.84 ? 'are close' : 'differ'} (${x} and ${y}, score ${like.toFixed(2)}); the birth dates ${same ? 'agree' : `differ${gap ? ` by ${gap} year${gap === 1 ? '' : 's'}` : ''}`} (${a} against ${b})${land == null ? '' : `; the countries ${land ? 'agree' : `differ (${l1.join(', ')} against ${l2.join(', ')})`}`}. ${status === 'likely_false_positive' ? 'Confirm the birth date from an identity document, then record why it was cleared.' : 'Compare an identity document before any dealing.'}` };
}

// "owned 30% by A and 25% by B, both on the SDN list": the US rule adds the shares of blocked owners together
export function ownership(text) {
  if (!/\b(?:own(?:s|ed|ership)?|shareholders?|stake|50\s*(?:%|percent)\s*rule)\b/i.test(text) || !/\b(?:SDNs?|sanctioned|blocked|designated|listed)\b/i.test(text)) return null;
  const all = [...text.matchAll(/(\d{1,3}(?:\.\d+)?)\s*(?:%|percent)(?!\s*rule)/gi)]; if (!all.length || all.length > 6) return null;
  // "30% by one SDN" names the owner after the share, "an SDN owns 45%" before it
  const parts = all.map((m, i) => { const to = m.index + m[0].length, next = text.slice(to, all[i + 1]?.index ?? to + 90).split(/[.;?]\s/)[0], prev = text.slice(i ? all[i - 1].index + all[i - 1][0].length : Math.max(0, m.index - 90), m.index).split(/[.;:?]\s/).at(-1); return { pct: +m[1], near: /^\s*(?:(?:is\s+)?(?:owned|held)\s+)?by\b|^\s*\(/i.test(next) ? next.replace(/(?:,|\band\b)[^,]*$/, (x) => (all[i + 1] ? '' : x)) : prev }; });
  const clean = /\b(?:not (?:sanctioned|listed|blocked|designated|an SDN)|non-?sanctioned|unsanctioned|clean|non-?SDN|unlisted)\b/i, bad = parts.filter((p) => !clean.test(p.near) && (/\b(?:SDNs?|sanctioned|blocked|designated|listed)\b/i.test(p.near) || /\b(?:both|all|each)\b[^.;]{0,40}\b(?:SDNs?|sanctioned|blocked|designated|listed)\b/i.test(text))), rest = parts.filter((p) => !bad.includes(p)); if (!bad.length || bad.reduce((x, p) => x + p.pct, 0) > 100 || rest.some((p) => !clean.test(p.near) && p.pct !== 50 && p.pct !== 100)) return null;
  const sum = Math.round(bad.reduce((x, p) => x + p.pct, 0) * 100) / 100, us = sum >= 50; return { sum, us, say: `${us ? 'BLOCKED under the US 50 percent rule' : 'NOT BLOCKED by ownership alone under the US 50 percent rule'}: blocked owners hold ${bad.map((p) => `${p.pct}%`).join(' + ')}${bad.length > 1 ? ` = ${sum}%` : ''} together, and OFAC treats a company as blocked at 50% or more in total, even when the company itself is not listed.${us ? '' : ' OFAC still advises caution below 50%, and control can matter.'} The EU looks at more than 50% or control, and the UK at more than 50% or control, so those need their own check.` };
}

export async function answerScreen(q = {}, { ix = load(), now = new Date() } = {}) {
  const a = readAsk(q), checked_at = `${now.toISOString().slice(0, 19)}Z`, have = LISTS.filter(([k]) => ix.meta[k]), base = { name: a.names.join('; ') || a.wallets[0] || a.imo[0] || null, matched: null, matches: [], lists: have.map(([k, , n]) => `${n}, read ${ix.meta[k].read}`), match_score: null, checked_at };
  if (!have.length) throw new Error('no sanctions list is held');
  const al = alertCase(q); if (al) { const f = search(ix, al.listed, { person: true }).filter((h) => h.score >= 0.95).slice(0, 2); return { ...base, name: al.name, matched: al.status !== 'likely_false_positive', matches: al.status === 'likely_false_positive' ? [] : f.map((h) => sayEntry(h.entry, h)), match_score: Math.round(al.like * 100) / 100, status: al.status, answer: `${al.say}${f.length ? ` The list holds ${f.map((h) => sayEntry(h.entry, h)).join('; ')}.` : ` No entry named ${al.listed} is on the lists read today, so this rests on the two records in the question.`}` }; }
  // "how do you use aliases vs. legal names in your decision?"
  if (/\bhow\b[^.?]*\b(?:alias(?:es)?|trade names?|AKAs?)\b|\b(?:alias(?:es)?|trade names?)\b\s+(?:vs\.?|versus|against|or)\s+(?:the\s+)?legal names?/i.test(a.text)) { const hits = a.names.map((n) => search(ix, n).find((h) => h.score >= 0.95)).filter(Boolean), says = /\b(?:list|OFAC|SDN|entry)\b[^.?]{0,40}\b(?:has|holds|shows|contains|carries)\b[^.?]{0,30}\b(?:full |legal |primary )/i.test(a.text); return { ...base, matched: hits.length > 0 || says, matches: hits.map((h) => sayEntry(h.entry, h)), match_score: hits[0]?.score ?? (says ? 1 : 0), status: 'explained', answer: `Both names are screened, and either can make a match. A legal name equal to the listed name is the strongest: ${says ? 'on the facts given that is this case, so treat it as a MATCH and hold until it is cleared' : 'treat it as a match'}. A listed alias counts the same as the listed name; an alias the list marks as weak only calls for review. A trade name that is not on the list, or is a shorter form of the listed name, is a possible match: confirm it with an address, registration number or owner before clearing or blocking, and record both names. ${hits.length ? `On today's lists: ${hits.map((h) => sayEntry(h.entry, h)).join('; ')}.` : a.names.length ? `On the lists read today, no entry is named ${a.names[0]}, so check the entry number in your own copy.` : ''}`.trim() }; }
  const own = ownership(a.text); if (own && !a.wallets.length) { const listed = a.names.map((n) => search(ix, n).find((h) => h.score >= 0.95)).filter(Boolean); return { ...base, matched: listed.length > 0, matches: listed.slice(0, 4).map((h) => sayEntry(h.entry, h)), match_score: listed[0]?.score ?? 0, status: own.us ? 'blocked_by_ownership' : 'not_blocked_by_ownership', answer: `${own.say} The shares and the owners' status are taken from the question.` }; }
  if (!a.names.length && !a.wallets.length && !a.imo.length && !a.docs.length) return { ...base, status: 'name_missing', answer: 'The question names no person, company, ship or wallet address, so nothing was screened.' };
  const read = (() => { const by = new Map(); for (const [k, , n] of have) { const d = ix.meta[k].read; if (!by.has(d)) by.set(d, []); by.get(d).push(n); } return [...by].map(([d, n]) => `${n.join(', ')}, read ${sayDay(d)}`).join('; '); })(), gone = LISTS.filter(([k]) => !ix.meta[k]).map(([, , n]) => n), other = /\b(PEP|politically exposed|SECO|Swiss|DFAT|Australian?\s+(?:sanctions|consolidated)|Canad\w+\s+(?:sanctions|consolidated|list)|Interpol|World Bank|adverse media)\b/i.exec(a.text)?.[1];
  const tail = `${gone.length ? ` Could not be read, so not checked: ${gone.join(', ')}.` : ''}${other ? ` Not checked here: ${other}.` : ''}`, lines = [], matches = []; let top = 0, any = false, review = false, unproved = false, idHit = false; const sides = [];

  // ---- exact identifiers: a wallet, ship number or document number is the entry's own, no guessing
  for (const [x, what] of [...a.wallets.map((w) => [w, 'Wallet']), ...a.imo.map((i) => [`IMO${i}`, 'Ship number']), ...a.docs.map((d) => [d, 'Number'])]) {
    const es = (ix.ids.get(x.toLowerCase()) || []).map((i) => ix.entries[i]).filter((e) => what !== 'Wallet' || /^0x|^bc1/i.test(x) || e.x.includes(x)); if (es.length) { any = idHit = true; top = 1; for (const e of es.slice(0, 5)) matches.push({ e, say: sayEntry(e), score: 1 }); lines.push(`MATCH: ${what.toLowerCase()} ${x} belongs to ${es.slice(0, 4).map((e) => sayEntry(e)).join('; ')}. This is the identifier printed in the list, not a name match`); }
    else if (what === 'Wallet') lines.push(`NO MATCH: wallet ${x} is not printed on any of the lists. Only OFAC and a few others publish wallet addresses, and dealings with listed wallets are not traced here`); else if (what === 'Ship number') lines.push(`NO MATCH: ${x.replace('IMO', 'IMO ')} is not on the lists`);
  }

  // ---- names
  for (const n of a.names) {
    const person = a.type === 'individual' ? true : a.type ? false : null, found = search(ix, n, { person }).map((h) => ({ ...h, w: weigh(h, a) })), fit = found.filter((h) => !h.w.differ.length), firm = (h) => h.score >= 0.95 && (h.entry.t !== 'individual' || words(n, true).length > 1), close = (h) => h.score >= 0.84;
    const strong = fit.filter(firm), sure = strong[0]?.score === 1 ? strong.filter((h) => h.score > 0.995 || h.entry.t === 'individual') : strong, near = fit.filter((h) => !sure.includes(h) && close(h)), off = found.filter((h) => h.w.differ.length && close(h)), pick = sure.length ? sure : near, best = pick[0] || off[0] || found[0];
    top = Math.max(top, best?.score || 0); const group = (hs) => { const by = new Map(); for (const h of hs) if (!by.has(h.entry.l)) by.set(h.entry.l, h); return [...by.values()]; }, G = group(pick), linked = pick.length ? follow(ix, G) : [], side = sure.length && sure[0].entry.t !== 'individual' ? group(near.filter((x) => (x.entry.t === 'individual') === (sure[0].entry.t === 'individual'))).filter((x) => ![...G, ...linked].some((y) => y.entry.l.slice(0, 7) === x.entry.l.slice(0, 7))) : [], label = a.names.length > 1 || a.wallets.length || a.imo.length ? `${n}: ` : '';
    for (const x of side) sides.push(x);
    const also = linked.length ? `. The same party is also listed as ${linked.map((x) => sayEntry(x.entry)).join('; ')}` : '', per = (h) => `${h.w.agree.length ? h.w.agree.join('; ') : ''}`;
    if (sure.length) { any = true; const h = sure[0], proof = sure.find((x) => x.w.agree.length); for (const x of [...G, ...linked]) matches.push({ e: x.entry, say: sayEntry(x.entry, x.via ? null : x), score: x.score });
      const single = h.entry.t !== 'individual', b = proof || h, whole = h.exact || h.whole && !a.born && sure.length <= G.length + 1; if (!proof && !single && !whole) review = true; if (!proof && !single) unproved = true;
      lines.push(`${label}${proof || single ? 'MATCH' : h.exact ? 'MATCH ON THE FULL NAME' : whole ? 'MATCH ON FIRST AND LAST NAME' : 'POSSIBLE MATCH, needs review'}: ${n} ${h.exact ? 'is the listed name of' : 'closely matches'} ${G.slice(0, 4).map((x) => sayEntry(x.entry, x)).join('; ')}. Name score ${h.score.toFixed(2)}${per(b) ? `; ${per(b)}` : ''}${b.w.open.length ? `; ${b.w.open.join('; ')}` : ''}${sure.length > G.length ? `. ${sure.length} entries in all fit this name` : ''}${also}`); }
    else if (near.length) { any = true; review = true; for (const x of [...G, ...linked]) matches.push({ e: x.entry, say: sayEntry(x.entry, x.via ? null : x), score: x.score }); const b = near.find((x) => x.w.agree.length) || near[0]; lines.push(`${label}POSSIBLE MATCH, needs review: no entry has exactly this name, but ${n} is close to ${G.slice(0, 3).map((x) => `${sayEntry(x.entry, x)}, score ${x.score.toFixed(2)}`).join('; ')}${also}${per(b) ? `. ${per(b)[0].toUpperCase()}${per(b).slice(1)}` : ''}${b.w.open.length ? `. ${b.w.open.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ')}` : ''}`); }
    else if (off.length) lines.push(`${label}NO CONFIRMED MATCH, likely a false positive: ${n} ${off[0].score >= 0.95 ? 'shares the name of' : 'is close to'} ${sayEntry(off[0].entry, off[0])}, but it differs: ${off[0].w.differ.join('; ')}. Record why it was cleared`);
    else lines.push(`${label}NO MATCH: ${n} is not on the lists, by name, listed alias or close spelling${best ? ` (nearest: ${best.entry.t === 'individual' ? nice(best.on) : best.on}, score ${best.score.toFixed(2)}, below the 0.84 needed for review)` : ''}`);
    if (words(n, true).length === 1 && a.type !== 'entity' && !sure.length) { lines[lines.length - 1] += '. If this is a person, one word is too little to clear them: the full name and birth date are needed'; }
    // with several names, each says for itself whether it is on the list the question names
    if (a.names.length > 1 && a.asked.length && pick.length) { const on = new Set([...G, ...linked, ...side].map((x) => x.entry.k)), no = a.asked.filter((k) => ix.meta[k] && !on.has(k)).map((k) => LISTS.find((l) => l[0] === k)[2]); if (no.length) lines[lines.length - 1] += `. Not on the list asked about (${no.join(', ')})`; }
  }
  if (any && !idHit && unproved | review && /\bescalat\w*|\bclear(?:ed)?\b/i.test(a.text)) lines[0] = `ESCALATE, do not clear on the name alone. ${lines[0]}`;
  const pos = any && !review, status = any ? (review && !idHit ? 'possible_match' : 'match') : lines.some((l) => /false positive/.test(l)) ? 'likely_false_positive' : 'no_match', sure = [...new Map(matches.map((m) => [m.e.l + m.e.id, m])).values()], asked = a.asked.filter((k) => ix.meta[k]), hitOn = new Set(sure.map((m) => m.e.k));
  const named = (k) => { const n = LISTS.find((l) => l[0] === k)[2]; return k !== 'ofac' ? n : !hitOn.has(k) ? n : sure.some((m) => m.e.k === k && /OFAC SDN/.test(m.e.l)) ? 'US OFAC SDN' : 'US OFAC non-SDN only, not the SDN list'; }, on = have.filter(([k]) => hitOn.has(k)).map(([k]) => named(k)), nearby = sides.filter((x) => !hitOn.has(x.entry.k)), off = have.filter(([k]) => !hitOn.has(k) && !nearby.some((x) => x.entry.k === k)).map(([, , n]) => n);
  const byList = any && have.length > 1 ? ` Listed on: ${on.join(', ')}.${off.length ? ` Not found on: ${off.join(', ')}.` : ''}${nearby.length ? ` Close entries to review: ${nearby.map((x) => sayEntry(x.entry, x)).join('; ')}.` : ''}` : '';
  // the list the question names is answered first
  const miss = any && a.names.length < 2 ? asked.filter((k) => !hitOn.has(k) && !nearby.some((x) => x.entry.k === k)) : [], sdnOnly = any && /\bSDN\b/.test(a.text) && !/non-SDN/i.test(a.text) && asked.includes('ofac') && hitOn.has('ofac') && !/^US OFAC SDN$/.test(named('ofac')), first = miss.length || sdnOnly ? `${[...(sdnOnly ? ['NOT ON THE OFAC SDN LIST, but on OFAC\'s separate non-SDN list'] : []), ...(miss.length ? [`NOT ON the ${miss.map((k) => LISTS.find((l) => l[0] === k)[2]).join(' or ')} list${hitOn.size && miss.length === asked.length ? ', but found on another list' : ''}`] : [])].join('. ')}. ` : '';
  const nonSdn = sure.length && sure.every((m) => /non-SDN/.test(m.e.l)) ? ' The OFAC non-SDN list restricts certain dealings; it is not a full asset block.' : '', own2 = !any && a.names.length && a.type !== 'individual' ? ' A company not on a list can still be blocked through its owners, which is not checked here.' : '';
  return { ...base, matched: any, matches: sure.slice(0, 12).map((m) => m.say), match_score: Math.round(top * 100) / 100, status, answer: `${first}${lines.join('. ')}.${byList}${nonSdn}${pos && !unproved || idHit ? '' : any ? ' A name match alone does not prove it is the same party.' : ''}${own2} Lists checked: ${read}.${tail}`.replace(/\.\.+/g, '.') };
}
