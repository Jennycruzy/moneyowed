// Reads the four official sanctions lists once a day and keeps one compact file per list: names, listed aliases, birth
// dates, countries, identifiers and wallet addresses. The files are read as a stream, so a 50 MB list never sits in memory.
// A list that cannot be read keeps its last good copy, with its own date.
import fs from 'node:fs';
import path from 'node:path';

const UA = { 'user-agent': 'sanctions-check/1.0' }, OFAC = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports';
export const SOURCES = {
  ofac: { name: 'US OFAC', files: { sdn: `${OFAC}/SDN.CSV`, alt: `${OFAC}/ALT.CSV`, add: `${OFAC}/ADD.CSV`, more: `${OFAC}/SDN_COMMENTS.CSV`, cons: `${OFAC}/CONS_PRIM.CSV`, consalt: `${OFAC}/CONS_ALT.CSV` }, least: 10000 },
  eu: { name: 'EU consolidated list', files: { eu: 'https://webgate.ec.europa.eu/fsd/fsf/public/files/csvFullSanctionsList_1_1/content?token=dG9rZW4tMjAxNw' }, least: 2000 },
  un: { name: 'UN Security Council list', files: { un: 'https://scsanctions.un.org/resources/xml/en/consolidated.xml' }, least: 400 },
  uk: { name: 'UK Sanctions List', files: { uk: 'https://sanctionslist.fcdo.gov.uk/docs/UK-Sanctions-List.csv' }, least: 2000 },
};

// quoted fields may hold the separator, doubled quotes and line breaks
export async function* csvRows(chunks, sep = ',') {
  let row = [], s = '', q = false, was = false; const dec = new TextDecoder();
  for await (const c of chunks) {
    const t = typeof c === 'string' ? c : dec.decode(c, { stream: true });
    for (let i = 0; i < t.length; i++) { const k = t[i];
      if (was) { was = false; if (k === '"') { s += '"'; continue; } q = false; }
      if (q) { if (k === '"') was = true; else s += k; } else if (k === '"' && s === '') q = true; else if (k === sep) { row.push(s); s = ''; } else if (k === '\n') { row.push(s.replace(/\r$/, '')); yield row; row = []; s = ''; } else s += k; }
  }
  if (s || row.length) { row.push(s); yield row; }
}
const uniq = (xs) => [...new Set(xs.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean))], nil = (s) => (/^\s*-0-\s*$/.test(s || '') ? '' : String(s || '').trim());
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
// "05 Dec 1954" -> 1954-12-05, "circa 1960" -> 1960, "dd/mm/1957" -> 1957
export function birth(s) { let m; const t = String(s || ''); if ((m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(t)) && MON.includes(m[2].toLowerCase())) return `${m[3]}-${String(MON.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; if ((m = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t)) && +m[1] && +m[2]) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if ((m = /(\d{4}-\d{2}-\d{2})/.exec(t))) return m[1]; return (/\b(1[89]\d\d|20[012]\d)\b/.exec(t) || [])[1] || ''; }
const entry = (list, id) => ({ l: list, id, t: '', p: '', d: '', n: [], w: [], b: [], c: [], x: [] });     // n: names, w: aliases the list itself calls weak, x: identifiers
const pack = (e) => ({ ...e, n: uniq(e.n), w: uniq(e.w).filter((x) => !e.n.includes(x)), b: uniq(e.b), c: uniq(e.c), x: uniq(e.x) });

// what OFAC keeps in its remarks: birth dates, nationality, identity numbers, ship numbers, wallet addresses
export function remarks(e, text) {
  for (const m of text.matchAll(/\bDOB ([^;.]+)/g)) e.b.push(birth(m[1]));
  for (const m of text.matchAll(/\b(?:nationality|citizen) ([A-Z][A-Za-z ,'()-]+?)(?=[;.]|$)/g)) e.c.push(m[1]);
  for (const m of text.matchAll(/\bPOB [^;]*?([A-Z][A-Za-z ]+)(?=[;.]|$)/g)) e.c.push(m[1]);
  for (const m of text.matchAll(/Digital Currency Address - \w+ ([A-Za-z0-9:]{20,120})/g)) e.x.push(m[1]);
  for (const m of text.matchAll(/\bIMO (\d{7})\b/g)) e.x.push(`IMO${m[1]}`);
  for (const m of text.matchAll(/\b(?:Passport|Tax ID No\.|Registration (?:ID|Number)|National ID No\.|Identification Number|Legal Entity Number|Company Number|SWIFT\/BIC)\s+([A-Z0-9][A-Z0-9/-]{5,24})\b/g)) e.x.push(m[1]);
  for (const m of text.matchAll(/\b([af])\.k\.a\. '([^']+)'/g)) e.w.push(m[2]);
}
export async function readOfac(f) {
  const by = new Map(), out = [];
  for (const [main, alt, list] of [['sdn', 'alt', 'US OFAC SDN list'], ['cons', 'consalt', 'US OFAC non-SDN list']]) {
    const more = new Map(); if (main === 'sdn' && f.more) for await (const r of csvRows(f.more)) if (r[1]) more.set(r[0], r[1]);
    const mine = new Map(); if (f[main]) for await (const r of csvRows(f[main])) { if (!/^\d+$/.test(r[0]) || !r[1]) continue; const e = entry(list, r[0]); e.n.push(r[1]); e.t = nil(r[2]) || 'entity'; e.p = nil(r[3]).replace(/\]\s*\[/g, ', ').replace(/[[\]]/g, ''); remarks(e, nil(r[11]) + (more.get(r[0]) || '')); mine.set(r[0], e); }
    if (f[alt]) for await (const r of csvRows(f[alt])) { const e = mine.get(r[0]); if (e && nil(r[3])) (/weak/i.test(r[4] || '') ? e.w : e.n).push(r[3]); }
    if (main === 'sdn' && f.add) for await (const r of csvRows(f.add)) { const e = mine.get(r[0]); if (e && nil(r[4])) e.c.push(nil(r[4])); }
    for (const [k, e] of mine) if (!by.has(k)) { by.set(k, e); out.push(pack(e)); }
  }
  return out;
}
export async function readEu({ eu }) {
  const by = new Map(); let h = null;
  for await (const r of csvRows(eu, ';')) {
    if (!h) { h = Object.fromEntries(r.map((k, i) => [k.replace(/^\uFEFF/, ''), i])); if (h.NameAlias_WholeName == null) throw new Error('EU list has changed its columns'); continue; }
    const g = (k) => r[h[k]] || '', id = g('Entity_EU_ReferenceNumber') || g('Entity_LogicalId'); if (!id) continue; let e = by.get(id); if (!e) by.set(id, e = entry('EU consolidated list', id));
    e.t ||= /person/i.test(g('Entity_SubjectType_ClassificationCode')) || g('Entity_SubjectType') === 'P' ? 'individual' : 'entity'; e.p ||= g('Entity_Regulation_Programme'); e.d ||= g('Entity_DesignationDate');
    if (g('NameAlias_WholeName')) (/low quality|weak/i.test(g('NameAlias_Remark')) ? e.w : e.n).push(g('NameAlias_WholeName')); e.b.push(birth(g('BirthDate_BirthDate') || g('BirthDate_Year'))); for (const k of ['Address_CountryDescription', 'BirthDate_CountryDescription', 'Citizenship_CountryDescription']) if (!/unknown/i.test(g(k))) e.c.push(g(k)); if (g('Identification_Number').length > 5) e.x.push(g('Identification_Number'));
  }
  return [...by.values()].map(pack);
}
export async function readUk({ uk }) {
  const by = new Map(); let h = null;
  for await (const r of csvRows(uk)) {
    if (!h) { if (r.includes('Unique ID')) h = Object.fromEntries(r.map((k, i) => [k.trim(), i])); continue; }
    const g = (k) => String(r[h[k]] ?? '').trim(), id = g('Unique ID'); if (!id) continue; let e = by.get(id); if (!e) by.set(id, e = entry('UK Sanctions List', id));
    const ty = g('Designation Type'); e.t ||= /individual/i.test(ty) ? 'individual' : /ship/i.test(ty) ? 'vessel' : 'entity'; e.p ||= g('Regime Name').replace(/^The | \((?:United Nations )?Sanctions\).*$| \(EU Exit\).*$|Regulations.*$/g, '').trim(); e.d ||= birth(g('Date Designated'));
    const nm = ['Name 1', 'Name 2', 'Name 3', 'Name 4', 'Name 5', 'Name 6'].map(g).filter(Boolean).join(' '); if (/primary/i.test(g('Name type')) && !/variation/i.test(g('Name type'))) e.n.unshift(nm); else (/low/i.test(g('Alias strength')) ? e.w : e.n).push(nm);
    for (const x of g('D.O.B').split(/[;|]|\s(?=\d\d\/)/)) e.b.push(birth(x)); for (const k of ['Nationality(/ies)', 'Address Country', 'Country of birth']) e.c.push(...g(k).split(/[;|/]|\(\d\)/)); if (/\b\d{7}\b/.test(g('IMO number'))) e.x.push(`IMO${/\b\d{7}\b/.exec(g('IMO number'))[0]}`); for (const k of ['Passport number', 'National Identifier number', 'Business registration number (s)']) e.x.push(...g(k).split(/[;,\s]+/).filter((x) => x.length > 5 && /\d{4}/.test(x)));
  }
  if (!h) throw new Error('UK list has changed its columns'); return [...by.values()].map(pack);
}
export async function readUn({ un }) {
  const out = []; let buf = ''; const dec = new TextDecoder(), un1 = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const take = () => { let m; while ((m = /<(INDIVIDUAL|ENTITY)>([\s\S]*?)<\/\1>/.exec(buf))) { const [all, kind, x] = m, g = (k) => un1((new RegExp(`<${k}>([^<]*)</${k}>`).exec(x) || [])[1] || '').trim(), e = entry('UN Security Council list', g('REFERENCE_NUMBER')); e.t = kind === 'INDIVIDUAL' ? 'individual' : 'entity'; e.p = g('UN_LIST_TYPE'); e.d = g('LISTED_ON').slice(0, 10); e.n.push(['FIRST_NAME', 'SECOND_NAME', 'THIRD_NAME', 'FOURTH_NAME'].map(g).filter(Boolean).join(' '));
    for (const a of x.matchAll(/<(?:INDIVIDUAL|ENTITY)_ALIAS>([\s\S]*?)<\/(?:INDIVIDUAL|ENTITY)_ALIAS>/g)) { const nm = un1((/<ALIAS_NAME>([^<]+)</.exec(a[1]) || [])[1] || ''); (/<QUALITY>\s*low/i.test(a[1]) ? e.w : e.n).push(nm); }
    for (const b of x.matchAll(/<INDIVIDUAL_DATE_OF_BIRTH>([\s\S]*?)<\/INDIVIDUAL_DATE_OF_BIRTH>/g)) e.b.push(birth((/<DATE>([^<]+)/.exec(b[1]) || [])[1] || (/<YEAR>([^<]+)/.exec(b[1]) || [])[1])); for (const c of x.matchAll(/<COUNTRY>([^<]+)<\/COUNTRY>/g)) e.c.push(un1(c[1])); for (const c of x.matchAll(/<NATIONALITY>\s*([\s\S]*?)<\/NATIONALITY>/g)) for (const v of c[1].matchAll(/<VALUE>([^<]+)</g)) e.c.push(un1(v[1])); for (const n of x.matchAll(/<NUMBER>([^<]{6,30})<\/NUMBER>/g)) e.x.push(n[1]);
    out.push(pack(e)); buf = buf.slice(m.index + all.length); } };
  for await (const c of un) { buf += typeof c === 'string' ? c : dec.decode(c, { stream: true }); if (/<\/(?:INDIVIDUAL|ENTITY)>/.test(buf)) take(); } take(); return out;
}
const READ = { ofac: readOfac, eu: readEu, un: readUn, uk: readUk };

// opened only when its turn to be read comes: a body left waiting can be closed by the other side and look complete
async function* stream(name, url, size) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(`${name} answered ${r.status}`);
  let n = 0; for await (const c of r.body) { n += c.length; yield c; } const want = +r.headers.get('content-length'); if (want && !r.headers.get('content-encoding') && want !== n) throw new Error(`${name} stopped at ${n} of ${want} bytes`); size[name] = n;
}
export async function build(dir, { only = Object.keys(SOURCES), log = () => {} } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  for (const k of only) try {      // one list at a time, to keep memory low
    const open = {}, size = {}; for (const [n, u] of Object.entries(SOURCES[k].files)) open[n] = stream(n, u, size);
    const rows = await READ[k](open); if (rows.length < SOURCES[k].least) throw new Error(`only ${rows.length} entries`);
    // a file cut short on the way must never pass as a shorter list: each file is held against its own last size
    const f = path.join(dir, `screen-${k}.jsonl`), m = path.join(dir, `screen-${k}.json`), was = fs.existsSync(m) ? JSON.parse(fs.readFileSync(m, 'utf8')) : null;
    for (const [n, v] of Object.entries(size)) if (was?.size?.[n] > v * 1.15) throw new Error(`${n} shrank from ${was.size[n]} to ${v} bytes`);
    if (was?.entries > rows.length * 1.1) throw new Error(`${rows.length} entries where ${was.entries} were held`);
    fs.writeFileSync(`${f}.new`, `${rows.map((e) => JSON.stringify(e)).join('\n')}\n`); fs.renameSync(`${f}.new`, f); fs.writeFileSync(m, JSON.stringify({ list: SOURCES[k].name, read_at: new Date().toISOString(), entries: rows.length, size })); log(`${k}: ${rows.length} entries`);
  } catch (e) { log(`${k}: kept the last copy (${e.message})`); }
}
if (process.argv[1] === import.meta.filename) { await build(process.argv[2], { log: console.log, ...(process.argv[3] ? { only: process.argv[3].split(',') } : {}) }); process.exit(0); }
