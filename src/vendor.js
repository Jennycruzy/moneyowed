// Is this supplier who it says it is? Tax number, legal registration, bank account number, sanctions and certificates, each
// against the official source that holds it: the EU's VIES, the LEI register (GLEIF), the SEC's company record, the
// Australian federal contract register, and the US and UN sanctions lists. Every check ends as passed, failed, or not
// checked with the reason. Nothing is estimated, a name match is never called proof, and "not checked" is never "clear".
import fs from 'node:fs';
import { packetCheck, nameQuestion, whichRegister, taxForm } from './vendorpacket.js';
import path from 'node:path';
import { answerRegistry } from './registry.js';
import { findCompany } from './filings.js';

const HEAD = { 'user-agent': 'vendor-check/1.0', accept: 'application/json' }, memo = new Map();
async function get(url, fetcher = fetch) {
  const hit = memo.get(url); if (hit && fetcher === fetch && Date.now() - hit.at < 300e3) return hit.v;
  const r = await fetcher(url, { headers: HEAD, signal: AbortSignal.timeout(9000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`answered ${r.status}`);
  const v = await r.json(); if (fetcher === fetch) { if (memo.size > 300) memo.delete(memo.keys().next().value); memo.set(url, { at: Date.now(), v }); } return v;
}
const LEGAL = /\b(?:incorporated|inc|corporation|corp|company|co|limited|ltd|plc|llc|llp|lp|gmbh|ag|kg|se|sa|sas|sarl|srl|spa|bv|nv|ab|as|asa|oy|oyj|aps|pty|pte|pvt|private|public|aktiengesellschaft|gesellschaft mit beschrankter haftung|sp z o o|s r o|kk|holdings?|the|and)\b/g;
const flat = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const core = (s) => flat(s).replace(LEGAL, ' ').replace(/\s+/g, ' ').trim() || flat(s);

// the full legal name, with only the spelling of its ending evened out: "Acme Ltd" is "ACME LIMITED" but not "ACME Co., Ltd."
const ENDS = { limited: 'ltd', incorporated: 'inc', corporation: 'corp', company: 'co', aktiengesellschaft: 'ag', proprietary: 'pty', private: 'pvt' };
export const legal = (s) => flat(s).split(' ').map((w) => ENDS[w] || w).join(' ').replace(/^the /, '').replace(/gesellschaft mit beschrankter haftung/, 'gmbh').replace(/\b([a-z]) (?=[a-z]\b)/g, '$1');
const hasEnd = (s) => /\b(?:inc|corp|co|ltd|plc|llc|llp|lp|gmbh|ag|kg|se|sa|sas|sarl|srl|spa|bv|nv|ab|as|asa|oy|oyj|aps|pty|pte|pvt|kk)$/.test(legal(s));
// ---- check digits, worked out here
const mod97 = (s) => { let r = 0; for (const c of s) for (const d of /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)) r = (r * 10 + +d) % 97; return r; };
export const ibanOk = (x) => { const s = x.replace(/\s/g, '').toUpperCase(); return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) && (IBAN_LEN[s.slice(0, 2)] ? s.length === IBAN_LEN[s.slice(0, 2)] : true) && mod97(s.slice(4) + s.slice(0, 4)) === 1; };
const IBAN_LEN = { AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HR: 21, HU: 28, IE: 22, IT: 27, LT: 20, LU: 20, LV: 21, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, TR: 26, AE: 23, SA: 24 };
export const abnOk = (x) => { const d = x.replace(/\D/g, ''); if (d.length !== 11) return false; const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]; return [...d].reduce((a, c, i) => a + (+c - (i === 0 ? 1 : 0)) * w[i], 0) % 89 === 0; };
export const acnOk = (x) => { const d = x.replace(/\D/g, ''); if (d.length !== 9) return false; return (10 - [...d.slice(0, 8)].reduce((a, c, i) => a + +c * (8 - i), 0) % 10) % 10 === +d[8]; };
export const gbVatOk = (x) => { const d = x.replace(/\D/g, '').slice(0, 9); if (d.length !== 9) return false; const t = [8, 7, 6, 5, 4, 3, 2].reduce((a, w, i) => a + +d[i] * w, 0) + +d.slice(7); return t % 97 === 0 || (t + 55) % 97 === 0; };
export const leiOk = (x) => /^[A-Z0-9]{18}\d{2}$/.test(x) && mod97(x) === 1;
const EU = 'AT|BE|BG|CY|CZ|DE|DK|EE|EL|GR|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK|XI';

// ---- what the question gives
const LAND = { AU: /\b(?:Australian?|Pty)\b/i, US: /\b(?:United States|USA|U\.S\.|US|Delaware|California|New York|Texas)\b/, GB: /\b(?:United Kingdom|UK|England|Scotland|Wales|British)\b/i, DE: /\b(?:Germany|German|GmbH)\b/i, FR: /\b(?:France|French|SARL)\b/i, IE: /\b(?:Ireland|Irish)\b/i, NL: /\b(?:Netherlands|Dutch|B\.?V\.?)\b/, ES: /\b(?:Spain|Spanish)\b/i, IT: /\b(?:Italy|Italian|S\.?r\.?l\.?|S\.p\.A\.?)\b/, SE: /\b(?:Sweden|Swedish)\b/i, SG: /\b(?:Singapore|Pte)\b/i, IN: /\b(?:India|Indian|Pvt)\b/i, CA: /\b(?:Canada|Canadian)\b/i, JP: /\b(?:Japan|Japanese)\b/i, CH: /\b(?:Switzerland|Swiss)\b/i, PL: /\b(?:Poland|Polish)\b/i };
const NAME = "((?!(?:VAT|ABN|ACN|EIN|LEI|IBAN|TIN|GST|ISO|SOC|OFAC|Tax|ID|This|That|The|Our|A|An|[A-Z]{2}[0-9]{6,})\\b)(?:[A-Z0-9À-ɏ][\\wÀ-ɏ&.'’-]*)(?:\\s+(?:(?:of|and|&|de|for|the)\\s+)?[A-Z0-9À-ɏ(][\\wÀ-ɏ&.'’()-]*(?:\\/[A-Z]\\b)?){0,7})";
const trim = (s) => String(s || '').replace(/\s*\((?=[^)]*(?:\d|\b(?:VAT|ABN|ACN|EIN|LEI|IBAN|TIN|Tax|CIK|ID)\b)).*$/, '').replace(/\s+(?:VAT|ABN|ACN|EIN|LEI|IBAN|TIN|Tax|with|before|for|has|have|is|registered|Check|Verify|Does|Is|OFAC|ISO|SOC|Vendor)\b.*$/, '').replace(/[\s.,;:'’]+$/, (m) => (/\.$/.test(m) ? '' : '')).trim();
export function readVendor(q = {}) {
  const text = String(q.question || q.query || q.prompt || '').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 4000), given = (x) => { const s = String(x ?? '').trim(); return s && !/^(?:n\/?a|none|null|unknown|not provided|-)$/i.test(s) ? s : ''; }, vatIn = given(q.vat_number), t = `${text}${vatIn && !text.replace(/\s/g, '').includes(vatIn.replace(/\s/g, '')) ? ` | tax number ${vatIn}` : ''}`;
  let vendor = given(q.vendor); const from = (re) => { const m = re.exec(text); return m ? trim(m[1]) : ''; };
  if (!vendor) vendor = from(new RegExp(`\\b(?:[Ll]egal|[Rr]egistered|[Cc]ontracting)\\s+(?:entity\\s+|company\\s+)?name(?:\\s+(?:is|of|reads))?\\s*[:=]?\\s*["“']?${NAME}`));
  if (!vendor) vendor = from(new RegExp(`\\b(?:[Vv]endor|[Ss]upplier|[Cc]ontractor|[Cc]ompany|[Pp]ayee|[Ff]irm|[Mm]erchant)(?:\\s+name)?(?:\\s*[:=]\\s*|\\s+(?:called\\s+|named\\s+)?)["“']?${NAME}`)) || from(new RegExp(`\\b(?:[Vv]erify|[Vv]alidate|[Cc]heck|[Oo]nboard(?:ing)?|[Pp]ay(?:ing)?|[Ii]s|[Dd]oes|[Vv]et)\\s+(?:out\\s+|whether\\s+|that\\s+|if\\s+)?(?:the\\s+)?(?:vendor\\s+|supplier\\s+)?["“']?${NAME}`)) || from(new RegExp(`\\b(?:for|of|belongs?\\s+to|from|by|with)\\s+${NAME}`));
  const iban = [...t.matchAll(/\b([A-Z]{2}\d{2}(?:\s?[A-Z0-9]{2,4}){3,8})\b/g)].map((m) => m[1]).filter((x) => x.replace(/\s/g, '').length >= 15 && x.replace(/\s/g, '') !== vatIn.replace(/\s/g, '') && /iban|account|bank/i.test(t.slice(Math.max(0, t.indexOf(x) - 40), t.indexOf(x))) || ibanOk(x))[0] || null, rest = iban ? t.replace(iban, ' ') : t;
  const vat = (() => { const m = new RegExp(`\\b(${EU}|GB|CHE)[\\s-]?((?=[A-Z0-9+*. -]*\\d)[A-Z0-9+*]{2,4}(?:[ .-]?[A-Z0-9+*]{1,4}){1,4})\\b`).exec(rest); if (!m) return null; const n = m[2].replace(/[ .-]/g, ''); return n.length >= 7 && n.length <= 13 && (n.match(/\d/g) || []).length >= 6 ? { land: m[1] === 'GR' ? 'EL' : m[1], n, said: m[0].trim() } : null; })();
  const pick = (re) => { const m = re.exec(rest); return m ? m[1].trim() : null; }, W = '(?:\\s+(?:number|no\\.?|id|is|of))*\\s*[:#(]?\\s*';
  const holder0 = from(new RegExp(`\\b(?:account\\s+(?:holder|name|owner)|(?:held|owned|registered)\\s+(?:by|in\\s+the\\s+name\\s+of)|in\\s+the\\s+name\\s+of|beneficiary)(?:\\s+(?:name|is|as|of))*\\s*[:=]?\\s*["“']?${NAME}`));
  return { text: t, vendor: vendor.replace(/^["“']|["”']$/g, ''), vat, iban, lei: pick(/\b([A-Z0-9]{18}\d{2})\b/), abn: pick(new RegExp(`\\bABN${W}(\\d[\\d ]{9,13}\\d)`, 'i')), acn: pick(new RegExp(`\\bACN${W}(\\d[\\d ]{7,10}\\d)`, 'i')), ein: pick(new RegExp(`\\b(?:EIN|TIN|tax\\s+(?:id|number|identification\\s+number))${W}(\\d{2}-?\\d{7})\\b`, 'i')) || pick(/\b(\d{2}-\d{7})\b/),
    holder: holder0?.replace(/\.\s+(?:Should|Is|Are|Can|Do|Does|Did|Please|Verify|Check|We|The|What|Which|How|Would|Will|Pay|They|Our)\b.*$/s, '') || holder0, land: vat && vat.land !== 'XI' ? (vat.land === 'EL' ? 'GR' : vat.land) : Object.entries(LAND).find(([, re]) => re.test(text))?.[0] || null, wants: { bank: /\bbank|\biban\b|account\s+(?:number|owner|holder|name)|payment\s+details/i.test(t), cert: (/\b(ISO\s*\/?\s*(?:IEC\s*)?\d{4,5}|SOC\s*[12]|PCI[\s-]?DSS|HIPAA|certificat\w+|accredit\w+|insurance)\b/i.exec(t) || [])[1] || null, tax: /\b(?:tax|vat|gst|ein|tin|abn)\b/i.test(t) } };
}

// ---- sanctions lists, kept on disk a day at a time
const csvRow = (l) => { const o = []; let s = '', q = false; for (const c of l) { if (c === '"') q = !q; else if (c === ',' && !q) { o.push(s.trim()); s = ''; } else s += c; } o.push(s.trim()); return o; };
export function parseLists({ sdn = '', alt = '', un = '' }) {
  const by = new Map(), add = (n, e) => { const k = core(n); if (k.length < 3) return; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }, us = new Map();
  for (const l of sdn.split(/\r?\n/)) { const r = csvRow(l); if (r.length < 4 || !/^\d+$/.test(r[0])) continue; const e = { list: 'US OFAC SDN list', name: r[1], id: r[0], programme: r[3].replace(/^-0-$/, '').replace(/\]\s*\[/g, ', ').replace(/[[\]]/g, ''), person: /individual/i.test(r[2]), country: null }; us.set(r[0], e); add(r[1], e); }
  for (const l of alt.split(/\r?\n/)) { const r = csvRow(l), e = us.get(r[0]); if (e && r[3]) add(r[3], { ...e, alias: r[3] }); }
  for (const m of un.matchAll(/<(ENTITY|INDIVIDUAL)>([\s\S]*?)<\/\1>/g)) { const g = (k) => (new RegExp(`<${k}>([^<]*)</${k}>`).exec(m[2]) || [])[1]?.replace(/&amp;/g, '&').trim() || '', name = ['FIRST_NAME', 'SECOND_NAME', 'THIRD_NAME', 'FOURTH_NAME'].map(g).filter(Boolean).join(' '), e = { list: 'UN Security Council list', name, id: g('REFERENCE_NUMBER'), programme: g('UN_LIST_TYPE'), person: m[1] === 'INDIVIDUAL' }; add(name, e); for (const a of m[2].matchAll(/<ALIAS_NAME>([^<]+)<\/ALIAS_NAME>/g)) add(a[1].replace(/&amp;/g, '&'), { ...e, alias: a[1] }); }
  return { by, us: us.size, un: (un.match(/<(?:ENTITY|INDIVIDUAL)>/g) || []).length };
}
const DIR = path.join(process.env.MONEYOWED_DATA || path.join(import.meta.dirname, '..', 'data'), 'sanctions'), OFAC = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports';
const FILES = { sdn: `${OFAC}/SDN.CSV`, alt: `${OFAC}/ALT.CSV`, un: 'https://scsanctions.un.org/resources/xml/en/consolidated.xml' }; let held = null, loading = null;
async function lists() {
  if (held && Date.now() - held.at < 24 * 36e5) return held; if (loading) return loading;
  loading = (async () => {
    fs.mkdirSync(DIR, { recursive: true }); const raw = {}, at = [];
    await Promise.all(Object.entries(FILES).map(async ([k, u]) => { const f = path.join(DIR, `${k}.txt`), age = fs.existsSync(f) ? Date.now() - fs.statSync(f).mtimeMs : Infinity;
      if (age > 24 * 36e5) try { const r = await fetch(u, { headers: { 'user-agent': HEAD['user-agent'] }, signal: AbortSignal.timeout(40000) }), b = r.ok ? await r.text() : ''; if (b.length > 1e5) { fs.writeFileSync(`${f}.new`, b); fs.renameSync(`${f}.new`, f); } } catch { /* the copy on disk is used, with its own date */ }
      if (fs.existsSync(f)) { raw[k] = fs.readFileSync(f, 'utf8'); at.push(fs.statSync(f).mtimeMs); } }));
    const p = parseLists(raw); held = { ...p, at: p.us && p.un ? Date.now() : Date.now() - 24 * 36e5 + 300e3, read: at.length ? new Date(Math.min(...at)).toISOString().slice(0, 10) : null }; return held;
  })().finally(() => { loading = null; }); return loading;
}
export const warmLists = () => lists().catch(() => null);

const addr = (a) => [...(a?.addressLines || []), a?.postalCode, a?.city, a?.country].filter(Boolean).join(', ');
const same = (a, b) => { const x = core(a), y = core(b); return !!x && !!y && (x === y || flat(a) === flat(b)); };
// who may be paid: the same legal entity. "Siemens Trading LLC" is not "Siemens AG", though both carry the name
const endOf = (x) => (/\b(inc|corp|co|ltd|plc|llc|llp|lp|gmbh|ag|kg|se|sa|sas|sarl|srl|spa|bv|nv|ab|as|asa|oy|oyj|aps|pty|pte|pvt|kk)$/.exec(legal(x)) || [])[1] || null;
const payee = (a, b) => legal(a) === legal(b) || (core(a) === core(b) && (!endOf(a) || !endOf(b) || endOf(a) === endOf(b)));
// the register writes some endings out in full: "Siemens AG" is held as "Siemens Aktiengesellschaft"
const LONG = { ag: 'Aktiengesellschaft', gmbh: 'Gesellschaft mit beschränkter Haftung', ltd: 'Limited', inc: 'Incorporated', corp: 'Corporation', plc: 'Public Limited Company', sa: 'Société Anonyme', nv: 'Naamloze Vennootschap', bv: 'Besloten Vennootschap', ab: 'Aktiebolag', oy: 'Osakeyhtiö' };
const writtenOut = (name) => { const m = /^(.*?)[\s,]+([A-Za-z.]{2,5})\.?$/.exec(String(name || '').trim()), long = m && LONG[m[2].replace(/\./g, '').toLowerCase()]; return long ? `${m[1]} ${long}` : null; };
const like = (a, b) => { const x = core(a), y = core(b); return same(a, b) || (x.length > 3 && y.length > 3 && (` ${y} `.includes(` ${x} `) || ` ${x} `.includes(` ${y} `))); };

// register entries already pasted into the question: one company or several? A LEI belongs to one legal entity only
export function pastedEntries(text) {
  if (!/\b(?:same|single|one|distinct|different|separate|duplicates?)\b/i.test(text)) return null;
  const rows = [...text.matchAll(/([\p{Lu}\d][^;:|()\u2014]{1,80}?)\s*\(\s*([A-Z]{2})\s*,\s*(?:LEI\s*)?([A-Z0-9]{8,20})(?:\.{2,3}|…)?\s*(?:,\s*([A-Z]+)(?:\s*\/\s*([A-Z]+))?)?\s*\)/gu)].map((m) => ({ name: m[1].replace(/^.*[?!]\s+/, '').replace(/^(?:and|or)\s+/i, '').trim(), land: m[2], lei: m[3], status: m[4] || null, reg: m[5] || null }));
  return rows.length > 1 ? rows : null;
}

// a payment described without any identifier: the signs of a diverted payment that the words themselves state
export function payRisk(t) {
  const other = /\b(?:different|another|other|unrelated|mismatch\w*|does not match|doesn't match|not match\w*)\b[^.;?]{0,40}\b(?:beneficiary|account|payee|holder|name|party|entity)\b|\b(?:beneficiary|account (?:name|holder)|payee)\b[^.;?]{0,40}\b(?:differs?|different|mismatch\w*|does not match|doesn't match|unrelated)\b/i.test(t), pay = /\b(?:bank|wire|payment|beneficiary|IBAN|remit\w*|transfer)\b/i.test(t), haven = /\b(Cayman(?: Islands)?|British Virgin Islands|BVI|Seychelles|Panama|Belize|Bermuda|Marshall Islands|Vanuatu|Mauritius|Isle of Man|Jersey|Guernsey|Labuan|Samoa)\b/i.exec(t)?.[1];
  if (!other || !pay) return null; const changed = /\b(?:new|changed?|updated?|switch\w*)\b[^.;?]{0,30}\b(?:bank|account|payment|wire)\b/i.test(t);
  const signs = ['the account is held under a different name from the company that signed the contract, which is the main sign of a diverted payment (business email compromise) or of an undisclosed third party', haven && `the account is in ${haven}${/\b(?:US|U\.S\.|Delaware|American)\b/.test(t) ? ', while the contract is with a US company' : ', which may not be where the vendor trades'}, so funds are hard to recall and the owner is hard to trace; it also raises sanctions, money-laundering and withholding-tax questions`, changed && 'the bank details are new or changed'].filter(Boolean);
  return { signs, answer: `HIGH RISK: do not pay. ${signs.map((x, i) => `${i + 1}) ${x[0].toUpperCase()}${x.slice(1)}`).join('. ')}. Before any payment: call the vendor on a number you already hold, not one in the request; ask for a bank letter showing the account holder; get a signed contract amendment that names the beneficiary and says why it is paid; screen the beneficiary and its owners for sanctions; and have a second person approve. If the vendor cannot explain it, pay only an account in the name of the company on the contract. Judged on the facts in the question; no company was looked up, because none is named.` };
}

const HOME = { GB: 'the United Kingdom', IE: 'Ireland', NO: 'Norway', FR: 'France', FI: 'Finland', CZ: 'the Czech Republic', SK: 'Slovakia', PL: 'Poland', EE: 'Estonia', LV: 'Latvia', CH: 'Switzerland', SG: 'Singapore', BR: 'Brazil' };
// the UK company number written in the question, eight characters
export const ukNumber = (t) => (/\b(?:company|registration|registered|companies\s+house|CRN)\s*(?:reg(?:istration)?\s*)?(?:number|no\.?|#)?\s*(?:is|of|:)?\s*((?:0\d|1\d|SC|NI|OC|SO|NC)\d{6})\b/i.exec(t) || [])[1]?.toUpperCase() || null;
export async function answerVendor(q = {}, { fetcher, sanctions, supplier, register = fetcher ? null : answerRegistry, now = new Date() } = {}) {
  const v = readVendor(q), checks = [], add = (check, result, say, more = {}) => checks.push({ check, result, say, ...more }); let abnName = null, regName = null, regAddr = null, regId = null, taxValid = null;
  // eight digits starting 0, or a Scottish or Northern Irish prefix, is a UK number by its form; any other needs the country or a UK ending
  const ukSaid = v.vat ? null : ukNumber(v.text), ukNo = ukSaid && (v.land === 'GB' || !v.land && (/^(?:0|[A-Z])/.test(ukSaid) || /\b(?:plc|ltd|limited|llp)\b/i.test(v.vendor))) ? ukSaid : null;
  const named = v.vendor, down = (e) => `did not answer (${/abort|timeout/i.test(e.message) ? 'timed out' : e.message})`;
  const packet = packetCheck(v.text, { now }) || nameQuestion(v.text) || whichRegister(v.text); if (packet) return { ...packet, checked_at: `${now.toISOString().slice(0, 19)}Z` };
  const pasted = pastedEntries(v.text); if (pasted) {
    const cut = Math.min(...pasted.map((x) => x.lei.length)), ids = new Set(pasted.map((x) => x.lei.slice(0, cut))), one = ids.size === 1, word = named && pasted.filter((x) => ` ${flat(x.name)} `.includes(` ${core(named)} `)), old = pasted.filter((x) => x.reg === 'LAPSED');
    return { vendor: named || null, vat_number: null, valid: null, registered_name: null, registered_address: null, status: one ? 'one_entity' : 'distinct_entities', checks: [{ check: 'registration', result: 'not_checked', detail: 'judged from the register entries quoted in the question' }], checked_at: `${now.toISOString().slice(0, 19)}Z`,
      answer: `${one ? `SINGLE ENTITY: the ${pasted.length} entries carry the same LEI` : `DISTINCT LEGAL ENTITIES: the ${pasted.length} entries carry ${ids.size} different LEIs, and a LEI belongs to one legal entity only, so they are not a single counterparty`} (${pasted.map((x) => `${x.name}, ${x.land}`).join('; ')}).${one ? '' : ` Whether they share an owner is not shown by these entries.${named ? ` ${word.length ? `Only ${word.map((x) => x.name).join(' and ')} ${word.length === 1 ? 'has' : 'have'} "${named}" in the name, but` : `None has "${named}" in the name, and`} a search word does not show which is your vendor: ask for its full legal name, company number or LEI before using any of them.` : ''}`}${old.length ? ` LEI renewal has lapsed for ${old.map((x) => x.name).join(' and ')}, so ${old.length === 1 ? 'that entry' : 'those entries'} may be out of date.` : ''}` };
  }
  const risk = !v.vat && !v.lei && !v.abn && !v.ein && !v.iban && (!named || core(named).split(' ').every((w) => /^(?:us|usa|uk|eu|delaware|nevada|wyoming|offshore|foreign|new|vendor|supplier|contractor|company|)$/.test(w))) ? payRisk(v.text) : null;
  if (risk) return { vendor: null, vat_number: null, valid: null, registered_name: null, registered_address: null, status: 'high_risk', checks: [{ check: 'bank account', result: 'failed', detail: risk.signs.join('; ') }], checked_at: `${now.toISOString().slice(0, 19)}Z`, answer: risk.answer };
  if (!named && !v.vat && !v.lei && !v.abn && !v.ein && !v.iban) return { vendor: null, vat_number: null, valid: null, registered_name: null, registered_address: null, status: 'details_missing', checks: [], checked_at: now.toISOString().slice(0, 19) + 'Z', answer: 'The question names no vendor and gives no tax number, company identifier or bank account, so there was nothing to check.' };

  await Promise.all([
    (async () => { // ---- tax number
      if (v.vat) {
        const id = `${v.vat.land}${v.vat.n}`;
        if (v.vat.land === 'GB') { if (!gbVatOk(v.vat.n)) { taxValid = false; add('tax number', 'failed', `UK VAT number ${id} fails its own check digits, so it cannot be a real number`); } else add('tax number', 'not_checked', `UK VAT number ${id} has correct check digits; whether HMRC has issued it is not checked here`); return; }
        if (v.vat.land === 'CHE') return add('tax number', 'not_checked', `Swiss number ${id} is not held in the EU register`);
        try {
          const r = await get(`https://ec.europa.eu/taxation_customs/vies/rest-api/ms/${v.vat.land}/vat/${v.vat.n}`, fetcher), code = r?.userError;
          if (!r || !['VALID', 'INVALID'].includes(code)) return add('tax number', 'not_checked', `the EU VAT register could not check ${id} just now (${String(code || 'no answer').toLowerCase().replace(/_/g, ' ')})`);
          taxValid = r.isValid; if (!r.isValid) return add('tax number', 'failed', `VAT number ${id} is not valid in the EU register (VIES)`);
          const nm = /^-*$/.test(r.name || '') ? null : r.name.replace(/\s+/g, ' ').trim(), ad = /^-*$/.test(r.address || '') ? null : r.address.replace(/\s*\n\s*/g, ', ').trim(); regName = nm; regAddr = ad;
          if (nm && named && !like(nm, named)) return add('tax number', 'failed', `VAT number ${id} is valid but belongs to ${nm}, not ${named}`, { kind: 'mismatch' });
          add('tax number', 'passed', `VAT number ${id} is valid in the EU register (VIES)${nm ? `, held by ${nm}${ad ? `, ${ad}` : ''}` : '; that country does not publish the holder\'s name, so the name is not confirmed by it'}`);
        } catch (e) { add('tax number', 'not_checked', `the EU VAT register ${down(e)}`); }
      } else if (v.abn) {
        if (!abnOk(v.abn)) { taxValid = false; return add('tax number', 'failed', `ABN ${v.abn} fails its own check digits, so it cannot be a real ABN`); }
        const s = supplier ? supplier(v.abn.replace(/\D/g, '')) : null;
        if (s?.name) { taxValid = true; regName = s.name; if (named && !like(s.name, named)) { return add('tax number', 'failed', `ABN ${v.abn} is on Australian federal contract notices for ${s.name}, not ${named}`, { kind: 'mismatch' }); } return add('tax number', 'passed', `ABN ${v.abn} is on Australian federal contract notices as ${s.name}`); }
        add('tax number', 'not_checked', `ABN ${v.abn} has correct check digits, but whether it is issued and to whom is not confirmed: it is not on the federal contract notices held here`);
      } else if (v.ein) add('tax number', 'pending', '', { ein: v.ein });
      else if (v.acn) { if (!acnOk(v.acn)) { taxValid = false; add('tax number', 'failed', `ACN ${v.acn} fails its own check digit, so it cannot be a real ACN`); } else add('tax number', 'not_checked', `ACN ${v.acn} has a correct check digit; whether it is registered is not confirmed here`); }
      else { // a number was written, but in no form a tax office issues: "VAT DE12345"
        const cand = String(q.vat_number || q.vat || q.tax_id || '').trim() || (/\b(?:VAT|tax)\s*(?:reg(?:istration)?\s*)?(?:number|no\.?|id)?\s*[:#]?\s*((?:AT|BE|BG|CY|CZ|DE|DK|EE|EL|ES|FI|FR|GB|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)\s?[0-9A-Z]{2,14})\b/.exec(v.text || '') || [])[1] || '', bad = cand ? taxForm(cand, 'VAT') : null;
        if (bad) { taxValid = false; add('tax number', 'failed', `${bad}, so it cannot be a valid number as written`); } else add('tax number', 'not_checked', 'no tax number is given'); }
    })(),
    (async () => { // ---- legal registration
      if (v.lei && !leiOk(v.lei)) return add('registration', 'failed', `LEI ${v.lei} fails its own check digits`);
      if (!v.lei && !named) return add('registration', 'not_checked', 'no company name is given to look up');
      try {
        const u = v.lei ? `https://api.gleif.org/api/v1/lei-records/${v.lei}` : `https://api.gleif.org/api/v1/lei-records?filter%5Bentity.legalName%5D=${encodeURIComponent(named)}&page%5Bsize%5D=20`, r0 = await get(u, fetcher), longName = !v.lei && ![].concat(r0?.data || []).some((d) => legal(d.attributes.entity.legalName.name) === legal(named)) ? writtenOut(named) : null, r1 = longName ? await get(`https://api.gleif.org/api/v1/lei-records?filter%5Bentity.legalName%5D=${encodeURIComponent(longName)}&page%5Bsize%5D=20`, fetcher).catch(() => null) : null, rows = [...[].concat(r1?.data || []), ...[].concat(r0?.data || [])].map((d) => ({ lei: d.attributes.lei, name: d.attributes.entity.legalName.name, status: d.attributes.entity.status, reg: d.attributes.registration?.status, law: d.attributes.entity.jurisdiction, city: d.attributes.entity.legalAddress?.city, ended: d.attributes.entity.expiration?.date, why: d.attributes.entity.expiration?.reason, gone: (d.attributes.entity.eventGroups || []).flatMap((g) => g.events || []).find((e) => e.type === 'DISSOLUTION' && e.effectiveDate)?.effectiveDate, no: d.attributes.entity.registeredAs, land: d.attributes.entity.legalAddress?.country, address: addr(d.attributes.entity.legalAddress) }));
        if (v.lei && !rows.length) return add('registration', 'failed', `LEI ${v.lei} is not in the LEI register`);
        let hit = rows; if (!v.lei) {
          const near = rows.filter((x) => same(x.name, named)), full = rows.filter((x) => legal(x.name) === legal(named)); hit = full; if (v.land && hit.some((x) => x.land === v.land)) hit = hit.filter((x) => x.land === v.land); const live = hit.filter((x) => x.status === 'ACTIVE'); if (live.length) hit = live;
          const digits = String(v.abn || '').replace(/\D/g, '').slice(2), byNo = digits && [...full, ...near].find((x) => String(x.no || '').replace(/\D/g, '') === digits); if (byNo) { hit = [byNo]; abnName = byNo.name; }
          // a name alone is not an identity: without its legal ending, or shared by several firms, it settles nothing
          const lands = (xs) => [...new Set(xs.map((h) => h.land))].slice(0, 5).join(', ');
          if (!hit.length) return add('registration', 'not_checked', near.length ? `no exact match for ${named} in the LEI register; the nearest is ${near[0].name} (${near[0].land}), which may be a different company` : `no company named ${named} is in the LEI register; many real companies have no LEI, so this neither confirms nor rules it out`);
          if (hit.length > 1) return add('registration', 'not_checked', `${hit.length} companies in the LEI register are named ${hit[0].name} (${lands(hit)}); a country, company number or LEI would settle which`);
          if (!byNo && !hasEnd(named) && hit[0].land !== v.land) return add('registration', 'not_checked', `the LEI register holds a company named ${hit[0].name} in ${hit[0].land}, but a bare name does not show it is this vendor; the full legal name with its country or company number would`);
        }
        const x = hit[0];
        if (v.lei && named && !like(x.name, named)) return add('registration', 'failed', `LEI ${v.lei} belongs to ${x.name}, not ${named}`, { kind: 'mismatch' });
        if (v.land && x.land && x.land !== v.land && !v.lei) return add('registration', 'not_checked', `the LEI register holds ${x.name} in ${x.land}, not in ${v.land} as the question suggests`);
        if (ukNo && x.land === 'GB' && x.no && x.no.replace(/^0+/, '').toUpperCase() !== ukNo.replace(/^0+/, '')) return add('registration', 'failed', `${x.name} is registered in the United Kingdom under company number ${x.no}, not ${ukNo}`, { kind: 'mismatch' });
        regId = x.lei; regName ||= x.name; regAddr ||= x.address; if (x.status !== 'ACTIVE') return add('registration', 'failed', `${x.name} is a real entry in the LEI register but not a current one: it is recorded as ${String(x.status || 'without a status').toLowerCase()}${x.ended ? ` since ${x.ended.slice(0, 10)}` : ''}${x.why ? ` (${String(x.why).toLowerCase().replace(/_/g, ' ')})` : ''}${x.gone ? `, dissolved in ${new Date(x.gone).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}` : ''}. LEI ${x.lei}${x.no ? `, company number ${x.no}` : ''}, jurisdiction ${x.law || x.land}, city ${x.city}`);
        add('registration', 'passed', `${x.name} is an active legal entity in the LEI register (LEI ${x.lei}${x.no ? `, company number ${x.no}` : ''}), ${v.lei || /jurisdiction|\bcity\b/i.test(v.text) ? `jurisdiction ${x.law || x.land}, city ${x.city}, ` : ''}${x.address}${x.reg === 'LAPSED' ? '; its LEI renewal has lapsed, so the entry may be out of date' : ''}`);
      } catch (e) { add('registration', 'not_checked', `the LEI register ${down(e)}`); }
    })(),
    (async () => { // ---- sanctions
      if (!named) return add('sanctions', 'not_checked', 'no name is given to screen');
      let l = null; try { l = sanctions || await lists(); } catch { /* said below */ } if (!l || (!l.us && !l.un)) return add('sanctions', 'not_checked', 'the sanctions lists could not be read just now');
      const hits = [...new Map([named, regName].filter(Boolean).flatMap((n) => l.by.get(core(n)) || []).map((h) => [`${h.list}${h.id}`, h])).values()], which = [l.us && 'US OFAC SDN', l.un && 'UN Security Council'].filter(Boolean).join(' and '), miss = [!l.us && 'the US OFAC list', !l.un && 'the UN list'].filter(Boolean).join(' and ');
      const sure = hits.filter((h) => [named, regName].filter(Boolean).some((n) => legal(n) === legal(h.name) || legal(n) === legal(h.alias || '') || core(n).includes(' ')));
      if (hits.length && !sure.length) return add('sanctions', 'not_checked', `the short name is close to ${hits[0].alias || hits[0].name} on the ${hits[0].list} (entry ${hits[0].id}); a person should compare address and identifiers`);
      if (hits.length) return add('sanctions', 'failed', `the name matches ${hits.slice(0, 3).map((h) => `${h.name}${h.alias ? ` (also known as ${h.alias})` : ''} on the ${h.list}${h.programme ? `, ${h.programme}` : ''}, entry ${h.id}`).join('; ')}. A matching name is not proof it is the same party: compare address and identifiers before any payment`, { kind: 'sanctions' });
      add('sanctions', miss ? 'not_checked' : 'passed', `no entry with this name or a listed alias on the ${which} list${l.us && l.un ? 's' : ''}${l.read ? ` (read ${l.read})` : ''}${miss ? `; ${miss} could not be read` : ''}. Spelling variants and owners are not screened`);
    })(),
  ]);

  // an Australian company's ABN ends in its company number, which the LEI register carries
  const tn = checks.find((c) => c.check === 'tax number'); if (abnName && tn?.result === 'not_checked') { taxValid = true; tn.result = 'passed'; tn.say = `ABN ${v.abn} carries the company number the LEI register gives for ${abnName}`; }
  // ---- a US tax number is settled by the SEC's record when the company files there
  const wait = checks.find((c) => c.result === 'pending'), us = (named && (wait || !v.land || v.land === 'US') && !regId && core(named).length > 2) || wait; if (us && named) {
    let s = null; try { let c = await findCompany(named, { fetcher }); if (!c || c.shared || !c.tickers?.length) { const d = await findCompany(core(named), { fetcher }); if (d?.tickers?.length && same(d.name.replace(/\([^)]*\)/g, ''), named)) c = d; } if (c && !c.shared) s = await get(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, '0')}.json`, fetcher); } catch { /* said below */ }
    const ok = s && same(s.name, named), ein = String(s?.ein || '').replace(/\D/g, ''), a = s?.addresses?.business, at = a ? [a.street1, a.city, a.stateOrCountry, a.zipCode].filter(Boolean).join(', ') : null;
    if (wait) { const d = wait.ein.replace(/\D/g, ''); delete wait.ein; if (ok && /[1-9]/.test(ein)) { taxValid = ein === d; wait.result = taxValid ? 'passed' : 'failed'; wait.say = taxValid ? `EIN ${v.ein} is the one ${s.name} gives in its SEC record` : `EIN ${v.ein} is not the one ${s.name} gives in its SEC record`; if (!taxValid) wait.kind = 'mismatch'; } else { wait.result = 'not_checked'; wait.say = `EIN ${v.ein} cannot be confirmed: the IRS publishes no lookup${ok ? '' : ', and no SEC filer matches the name'}`; } }
    const r = checks.find((c) => c.check === 'registration'); if (ok && s.tickers?.length && r.result === 'not_checked') { r.result = 'passed'; r.say = `${s.name} is an SEC-registered company (${s.tickers[0]}, company number ${+s.cik})${s.stateOfIncorporation ? `, incorporated in ${s.stateOfIncorporation}` : ''}`; regName ||= s.name; regAddr ||= at; }
  } else if (wait) { delete wait.ein; wait.result = 'not_checked'; wait.say = `EIN ${v.ein} cannot be confirmed without a company name`; }

  // ---- most companies have no LEI: the country's own register settles those, by number where the VAT number carries it
  const rc = checks.find((c) => c.check === 'registration'), land = v.vat ? v.vat.land.slice(0, 2) : v.land || (ukNo && HOME.GB ? 'GB' : null), no = ukNo && land === 'GB' ? ukNo.toUpperCase() : v.vat && { FR: v.vat.n.slice(-9), CZ: v.vat.n, FI: `${v.vat.n.slice(0, 7)}-${v.vat.n.slice(7)}` }[land]; if (register && rc?.result === 'not_checked' && HOME[land] && (named || no) && !regId) {
    let r = null; try { r = await register({ question: no ? `Look up company number ${no} in ${HOME[land]}` : `Look up ${named} in ${HOME[land]}` }, { now }); if (r?.status !== 'found' && no && named) r = await register({ question: `Look up ${named} in ${HOME[land]}` }, { now }); } catch { /* the LEI result stands */ }
    if (r?.status === 'found' && r.legal_name && r.registration_id) { const byNo = no && String(r.registration_id).replace(/\D/g, '') === no.replace(/\D/g, ''), tell = `company number ${r.registration_id}${r.incorporated ? `, registered on ${r.incorporated}` : ''}${r.registered_address ? `, ${r.registered_address}` : ''}`, src = `the official register of ${HOME[land]}`;
      if (byNo && named && !like(r.legal_name, named)) { rc.result = 'failed'; rc.kind = 'mismatch'; rc.say = `${v.vat ? `the company number inside VAT number ${land}${v.vat.n}` : `company number ${no}`} belongs to ${r.legal_name} in ${src}, not ${named}`; }
      else if (byNo || same(r.legal_name, named)) { const ok = r.active !== false; if (byNo || hasEnd(named)) { regId = r.registration_id; regName ||= r.legal_name; regAddr ||= r.registered_address; rc.result = ok ? 'passed' : 'failed'; rc.say = `${r.legal_name} is ${ok ? 'an active company' : `recorded as ${r.company_status || 'not active'}`} in ${src} (${tell})`; const age = r.incorporated && ok ? (now - Date.parse(r.incorporated)) / 864e5 : null; if (age != null && age < 400) rc.say += `. It is young, about ${Math.max(1, Math.round(age / 30))} months old, so ask for a trading history`; } else rc.say = `${r.legal_name} is in ${src} (${tell}), but a bare name does not show it is this vendor`; }
      const tax = checks.find((c) => c.check === 'tax number'); if (byNo && rc.kind !== 'mismatch' && tax?.result === 'failed' && land === 'FR') tax.say += `. The number is built on the right company number (${no}) for ${r.legal_name}, so the company is real, but VIES does not hold it as registered for trade between EU countries: ask the vendor or its tax office before treating the VAT on the invoice as good`; }
  }

  // ---- bank account and certificates
  if (v.iban) { const id = v.iban.replace(/\s/g, ''); if (!ibanOk(v.iban)) add('bank account', 'failed', `IBAN ${id} fails its own check digits, so a payment to it would be rejected`); else if (v.holder && named && !payee(v.holder, named)) add('bank account', 'failed', `the account is stated to be held by ${v.holder}, not ${named}${like(v.holder, named) ? ': a similar name is still a different legal entity' : ''}. A payee that is not the vendor is the main sign of a diverted payment, so do not pay this account until the vendor confirms it on a number you already hold and the bank confirms the holder`, { kind: 'mismatch' }); else add('bank account', 'not_checked', `IBAN ${id} is correctly formed (${id.slice(0, 2)}), but who owns it is not public: ${v.holder ? `the holder is stated as ${v.holder}, which still needs the bank's confirmation` : 'ask the bank for a confirmation of the account holder'}`); if (named && regAddr && id.slice(0, 2) !== v.land && v.land && ibanOk(v.iban)) checks.at(-1).say += `. The account is in ${id.slice(0, 2)} while the vendor is in ${v.land}`; }
  else if (v.holder && named && !payee(v.holder, named)) add('bank account', 'failed', `the account is stated to be held by ${v.holder}, not ${named}${like(v.holder, named) ? ': a similar name is still a different legal entity' : ''}. A payee that is not the vendor is the main sign of a diverted payment, so do not pay this account until the vendor confirms it on a number you already hold and the bank confirms the holder`, { kind: 'mismatch' });
  else if (v.wants.bank) add('bank account', 'not_checked', `${v.holder ? `the holder is stated as ${v.holder}, but` : 'no account number is given, and'} account ownership is not public: it needs a bank confirmation letter or a call to a number you already hold`);
  if (v.wants.cert) add('certificates', 'not_checked', `${v.wants.cert} cannot be confirmed from a public register here: ask for the certificate and check its number with the body that issued it`);

  const order = ['tax number', 'registration', 'bank account', 'sanctions', 'certificates']; checks.sort((a, b) => order.indexOf(a.check) - order.indexOf(b.check)); const shown = checks.filter((c) => !(c.check === 'tax number' && c.say === 'no tax number is given' && !v.wants.tax));
  const bad = shown.filter((c) => c.result === 'failed'), good = shown.filter((c) => c.result === 'passed'), open = shown.filter((c) => c.result === 'not_checked'), status = bad.length ? 'do_not_onboard_yet' : open.length || !good.length ? 'not_settled' : 'cleared', who = named || regName || (v.vat ? `VAT number ${v.vat.land}${v.vat.n}` : 'this vendor'), up = (s) => s[0].toUpperCase() + s.slice(1), list = (xs) => xs.map((c) => `${up(c.check)}: ${c.say}`).join('. ');
  // "should we pay this invoice?" gets its yes or no first
  const payAsk = /\b(?:should|shall|can|may|do|ok(?:ay)?\s+to|safe\s+to)\b[^.?]{0,50}\b(?:pay|release|approve|settle|remit|wire)\b[^?]{0,80}\?/i.test(v.text), payLead = !payAsk ? '' : status === 'cleared' ? 'YES on these checks. ' : bad.some((c) => c.check === 'bank account' && c.kind === 'mismatch') ? '' : bad.length ? 'NO, DO NOT PAY YET. ' : 'NOT YET. ';
  const answer = `${payLead}${status === 'cleared' ? `VERIFIED: ${who} passed every check asked for` : bad.length ? `NOT VERIFIED${bad.some((c) => c.check === 'bank account' && c.kind === 'mismatch') ? ', DO NOT PAY THIS ACCOUNT' : ''}: hold ${who}, ${bad.length === 1 ? 'one check' : `${bad.length} checks`} failed` : `NOT YET VERIFIED: nothing failed for ${who}, but ${open.length === 1 ? 'one check is' : `${open.length} checks are`} still open`}. ${bad.length ? `Failed: ${list(bad)}. ` : ''}${good.length ? `Passed: ${list(good)}. ` : ''}${open.length ? `Not checked: ${list(open)}.` : ''}`.replace(/\.\.+/g, '.').trim();
  const reg = checks.find((c) => c.check === 'registration'), valid = taxValid === false || reg?.result === 'failed' || bad.some((c) => c.kind === 'mismatch' && c.check !== 'bank account') ? false : taxValid === true || reg?.result === 'passed' ? true : null;
  return { vendor: named || null, vat_number: v.vat ? `${v.vat.land}${v.vat.n}` : v.abn || v.ein || v.acn || null, valid, registered_name: regName, registered_address: regAddr, registration_id: regId, status, checks: shown.map(({ check, result, say }) => ({ check, result, detail: say })), checked_at: `${now.toISOString().slice(0, 19)}Z`, answer };
}
