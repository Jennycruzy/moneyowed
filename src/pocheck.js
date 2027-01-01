// Purchase order checks that need no private ERP: a US federal award is looked up in the public award
// register (USAspending.gov, US Treasury), and an order whose figures are stated in the question is checked
// on those figures. Every number is copied from the question, read from the register, or worked out here.
const API = 'https://api.usaspending.gov/api/v2/search/spending_by_award/';
import { orderRule } from './poterms.js';
import { orderSheet } from './ordersheet.js';
import { quotedOrder, askedTotal } from './orderrecords.js';
import { orderExtract } from './orderextract.js';
export const US_SOURCE = { name: 'USAspending.gov award register', publisher: 'US Department of the Treasury', url: 'https://www.usaspending.gov' };
const CONTRACTS = ['A', 'B', 'C', 'D'], VEHICLES = ['IDV_A', 'IDV_B', 'IDV_B_A', 'IDV_B_B', 'IDV_B_C', 'IDV_C', 'IDV_D', 'IDV_E'];
const FIELDS = ['Award ID', 'Recipient Name', 'Award Amount', 'Awarding Agency', 'Awarding Sub Agency', 'Start Date', 'End Date', 'Last Date to Order', 'Base Obligation Date', 'Description', 'generated_internal_id'];

const LEGAL = /\b(inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|co|company|plc|gmbh|sarl|the)\b/g;
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(LEGAL, ' ').replace(/\s+/g, ' ').trim();
const n2 = (x) => Math.round(x * 100) / 100;
const cash = (x, cur) => { const s = x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }); return `${cur || 'USD'} ${s}`; };

// a US federal procurement instrument number: office code, two-digit year, instrument letter, serial
export const awardIn = (s) => { const m = /\b([A-Z0-9]{6})-?(\d{2})-?([A-HJ-NP-Z])-?([A-Z0-9]{4,8})\b/.exec(String(s || '').toUpperCase()); return m && (/[A-Z]/.test(m[1]) || /^\d{8}$/.test(m[4]) && !/-/.test(m[0])) && /\d/.test(m[4]) ? m.slice(1).join('') : null; }; // some agencies, the Smithsonian for one, have an office code of digits only

const cache = new Map();
export async function lookupAward(id, { fetcher = fetch, now = Date.now() } = {}) {
  const hit = cache.get(id);
  if (hit && now - hit.at < 6 * 3600000) return hit.award;
  let award = null;
  for (const award_type_codes of [CONTRACTS, VEHICLES]) {
    const ask = () => fetcher(API, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(9000), body: JSON.stringify({ filters: { award_ids: [id], award_type_codes }, fields: FIELDS, limit: 10, page: 1 }) });
    // the register is sometimes slow or briefly refuses: asked once more before saying it did not answer
    let r = await ask().catch(() => null);
    if (!r || r.status >= 500) r = await ask();
    if (!r.ok) throw new Error(`award register answered HTTP ${r.status}`);
    const rows = ((await r.json()).results || []).filter((x) => String(x['Award ID']).toUpperCase() === id);
    // the same number can sit under two parent contracts: then no single record is picked
    if (rows.length > 1) throw new Error('more than one award carries this number');
    if (rows.length) {
      const x = rows[0];
      award = { id, supplier: x['Recipient Name'], amount: x['Award Amount'], agency: x['Awarding Agency'], office: x['Awarding Sub Agency'], start: x['Start Date'] || null, signed: x['Base Obligation Date'] || null, end: x['End Date'] || x['Last Date to Order'] || null, desc: x.Description || null, url: `https://www.usaspending.gov/award/${encodeURIComponent(x.generated_internal_id)}` };
      break;
    }
  }
  if (cache.size > 500) cache.clear();
  cache.set(id, { at: now, award });
  return award;
}

// ---- reading an order from the question
const MONEY = /(?:(USD|AUD|EUR|GBP|CAD|BRL|NZD|SGD|CHF|INR|JPY|US\$|A\$|R\$|C\$|NZ\$|S\$|\$|€|£|₹|¥)\s*(\d[\d,]*(?:\.\d+)?)\s*(million|thousand|m|k|bn|billion)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(USD|AUD|EUR|GBP|CAD|BRL|NZD|SGD|CHF|INR|JPY)\b)/gi;
const CUR = { $: 'USD', 'US$': 'USD', 'A$': 'AUD', '€': 'EUR', '£': 'GBP', 'R$': 'BRL', 'C$': 'CAD', 'NZ$': 'NZD', 'S$': 'SGD', '₹': 'INR', '¥': 'JPY' };
const MULT = { million: 1e6, m: 1e6, thousand: 1e3, k: 1e3, billion: 1e9, bn: 1e9 };
const val = (s) => Number(String(s).replace(/,/g, ''));
// in order of how specific the wording is
const ROLES = [
  ['unit', /\b(unit price|price per|per unit|each)\b/i],
  ['cap', /\b(not[- ]to[- ]exceed|nte|cap|maximum value)\b/i],
  ['available', /\b(uncommitted|remaining|available|unspent|left in)\b/i],
  ['committed', /\b(already|to date|committed|spent|drawn|released so far|previously)\b/i],
  ['budget', /\bbudget\b/i],
  ['ceiling', /\b(approval (?:ceiling|limit|threshold|authority)|ceiling|authority limit|sign[- ]?off limit|doa limit|delegat\w*)\b/i],
  ['joint', /\b(require\w*|above|over|exceeding|greater than)\b/i],
  ['paid', /\b(paid|settled|remitted)\b/i],
  ['invoice', /\b(invoiced?|bill(?:ed)?)\b/i],
  ['award', /\b(award|contract)\b/i],
  ['po', /\b(po|purchase order|order|notional)\b/i],
];
// "an invoice arrives referencing PO-3099 for another $12,000": the order number there says which order, not whose amount
const REFERS = /\b(invoic\w*|bill\w*)\b([^.;]{0,40}?)\b(?:referenc\w*|against|citing|quoting|under|on|to|for)\s+(?:the\s+)?(?:same\s+)?#?(?:b?po|purchase order)\b[\s#:.-]*(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]*/gi;
function roleOf(before, after) {
  // "$12,000 paid last month": the word straight after the amount says what it is
  if (/^\s*(?:(?:was|were|already|been|has|have|fully)\s+)*(?:paid|settled|remitted)\b/i.test(after)) return 'paid';
  before = before.replace(REFERS, (all, a, b) => a + b + ' '.repeat(all.length - a.length - b.length));
  let best = null;
  for (const [role, re] of ROLES) { const all = [...before.matchAll(new RegExp(re.source, 'gi'))]; if (all.length) { const at = all.at(-1).index; if (!best || at > best.at + 14) best = { role, at }; } }
  if (best) return best.role;
  for (const role of ['committed', 'paid', 'available', 'cap', 'budget', 'invoice', 'po']) if (ROLES.find((r) => r[0] === role)[1].test(after.slice(0, 30))) return role;
  return null;
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = /\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/gi;
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// ---- what the question says the order's own record shows
const LABELS = 'po number|po no\\.?|purchase order number|order number|vendor name|vendor|supplier name|supplier|total amount|amount|total|department|dept|cost cent(?:er|re)|status|entered|created|order date|currency|buyer|requester|approved by';
const KEY = [['po', /^(po n|purchase order n|order n)/i], ['vendor', /^(vendor|supplier)/i], ['amount', /^(total|amount)/i], ['department', /^(department|dept)/i], ['cost_center', /^cost/i], ['status', /^status/i], ['entered', /^(entered|created|order date)/i]];
// a record quoted as labelled fields ("PO number: 26007756 Vendor: ... Status: Closed"); null with fewer than two
export function recordIn(text) {
  const hits = [...String(text || '').matchAll(new RegExp(`\\b(${LABELS})\\s*[:=]\\s*`, 'gi'))];
  if (hits.length < 2) return null;
  const rec = { at: hits[0].index, fields: 0 };
  hits.forEach((h, i) => {
    let v = text.slice(h.index + h[0].length, i + 1 < hits.length ? hits[i + 1].index : text.length);
    if (i + 1 === hits.length) v = v.split(/[.?!](?:\s|$)/)[0];
    v = v.split(/\s*[;(]/)[0].trim().replace(/[\s,.]+$/, '');
    const key = (KEY.find(([, re]) => re.test(h[1])) || [])[0];
    v = v.replace(/^["'“‘]+|["'”’]+$/g, '').trim();
    if (key && v && rec[key] == null) { rec[key] = v.slice(0, 120); rec.fields++; }
  });
  return rec.fields >= 2 ? rec : null;
}
// in order: a state that blocks the order is read before one that allows it
const STATES = [
  ['pending', /\b(pending (?:approval|review|sign[- ]?off|authori[sz]ation)|awaiting (?:approval|review|sign[- ]?off|authori[sz]ation)|not (?:yet )?approved|unapproved|draft|under review|in review)\b|^\s*pending\s*$/gi],
  ['rejected', /\b(rejected|declined|denied)\b/gi],
  ['cancelled', /\b(cancell?ed|void(?:ed)?|withdrawn)\b/gi],
  ['hold', /\b(on hold|blocked|suspended|frozen)\b/gi],
  ['expired', /\b(expired|lapsed)\b/gi],
  ['closed', /\b(closed|fully (?:billed|invoiced|paid)|paid in full)\b/gi],
  ['approved', /\bapproved\b/gi],
  ['open', /\b(open|released|active|issued|confirmed)\b/gi],
];
const ASKING = /\b(confirm\w*|whether|if|verif\w*|check\w*|asks?|asked|asking|ensure|make sure|tell me|wants? to know|claims?|claimed|says?|said|told|states? that|according to)\b/i;
// is the wording at this place a statement? a question, a request to confirm and a party's own claim are not
function stated(t, at, verb) {
  const start = Math.max(t.lastIndexOf('. ', at), t.lastIndexOf('? ', at), t.lastIndexOf('! ', at), t.lastIndexOf('; ', at)) + 1;
  const rest = t.slice(at), e = rest.search(/[.?!;](?:\s|$)/);
  if (e >= 0 && rest[e] === '?') return false;
  return !(verb && ASKING.test(t.slice(start, at)));
}
// the order's recorded state: { cls, say, span } or null when none is stated or the wording is negated
export function statusIn(text, rec = null) {
  const t = String(text || '');
  const found = [];
  if (rec?.status) { const at = t.indexOf(rec.status, rec.at); found.push({ raw: rec.status, at: Math.max(at, 0) }); }
  let m = /\bstatus\s*(?:[:=]|\bis\b|\bwas\b|\bshows\b|\breads\b)\s*["'“]?([A-Za-z][A-Za-z /-]{1,40})/i.exec(t);
  if (m && !/\b(invoice|payment|delivery|shipment|receipt|vendor|supplier)\s*$/i.test(t.slice(Math.max(0, m.index - 12), m.index)) && stated(t, m.index, !/^status\s*[:=]/i.test(m[0]))) found.push({ raw: m[1], at: m.index + m[0].length - m[1].length });
  // "vendor Acme, $42,000, status APPROVED, ...": a state written as a field, with no colon
  m = /(,\s*)?\b[Ss]tatus\s+(?:is\s+)?((?:not\s+(?:yet\s+)?)?(?:approved|pending(?:\s+[a-z]+)?|rejected|cancell?ed|on hold|closed|open|expired|draft))\b/i.exec(t);
  if (m && !found.length && !/\b(invoice|payment|delivery|shipment|receipt)\s*$/i.test(t.slice(Math.max(0, m.index - 12), m.index)) && stated(t, m.index, !(m[2] === m[2].toUpperCase()))) found.push({ raw: m[2], at: m.index + m[0].length - m[2].length });
  m = /\b(?:PO|BPO|purchase order|order)\b[\s#:.-]*(?:#?[A-Z0-9][A-Z0-9-]*\s+)?(?:is now|is currently|is marked(?: as)?|has been|marked(?: as)?|shows as|is|was)\s+((?:not\s+(?:yet\s+)?)?[A-Za-z][A-Za-z /-]{1,40})/i.exec(t);
  if (m && stated(t, m.index, true)) found.push({ raw: m[1], at: m.index + m[0].length - m[1].length });
  for (const f of found) {
    const cut = new RegExp(`\\b(?:${LABELS})\\b`, 'i').exec(f.raw.slice(1));
    const raw = cut ? f.raw.slice(0, cut.index + 1) : f.raw;
    for (const [cls, re] of STATES) {
      const all = [...raw.matchAll(re)];
      if (!all.length) continue;
      if (cls !== 'pending' && /\b(not|never|no longer)\s+(?:yet\s+)?$/i.test(raw.slice(0, all[0].index))) return null;
      return { cls, say: [...new Set(all.map((x) => x[0].toLowerCase().trim()))].join(' and '), span: [f.at, f.at + raw.length] };
    }
  }
  return null;
}
// words that can undo a match of figures; when one is stated and nothing here decides it, the answer is left open
const FLAGS = /\b(duplicate|already (?:been )?paid|paid twice|double[- ]bill\w*|cancell?ed|rejected|on hold|expired|fully (?:billed|invoiced|paid)|closed)\b/gi;
// the first such word that is not denied ("not a duplicate") and is not the status already read
function flagIn(text, st, saidOnly = false) {
  for (const f of text.matchAll(FLAGS)) {
    if (st && f.index >= st.span[0] && f.index < st.span[1]) continue;
    if (saidOnly && !stated(text, f.index, true)) continue;
    if (/\b(not|no|never|isn't|wasn't|without)\s+(?:an?\s+|yet\s+|been\s+)?$/i.test(text.slice(Math.max(0, f.index - 16), f.index))) continue;
    return f[0].toLowerCase();
  }
  return null;
}

export function readOrder(question) {
  const text = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6000);
  const o = { text, money: [], lines: [], dates: [], qty: {}, tolerance: null, leadDays: null, currency: null };
  let m;
  // line arithmetic: "$48.00 × 150 = $7,200" or "150 × $52.00"
  const sym = '(?:USD|AUD|EUR|GBP|CAD|BRL|NZD|SGD|CHF|INR|JPY|US\\$|A\\$|R\\$|C\\$|NZ\\$|S\\$|\\$|€|£|₹|¥)\\s*';
  const lineRe = new RegExp(`${sym}(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:/unit|each|per unit)?\\s*[×x*@]\\s*(\\d[\\d,]*)|\\b(\\d[\\d,]*)\\s*(?:(?:units?|pcs|items)?\\s*[×x*@]|(?:units?|pcs|pieces|items|cases|boxes|kits|seats|licen[cs]es|pallets|crates)\\s+(?:at|of|for)(?!\\s+(?:a\\s+)?total))\\s*${sym}(\\d[\\d,]*(?:\\.\\d+)?)`, 'gi');
  const spans = [];
  while ((m = lineRe.exec(text))) {
    const head = text.slice(0, m.index), inv = Math.max(head.toLowerCase().lastIndexOf('invoice'), head.toLowerCase().lastIndexOf('billed')), po = Math.max(head.search(/\b(po|purchase order|ordered)\b(?!.*\b(po|purchase order|ordered)\b)/i), -1);
    const price = val(m[1] ?? m[4]), qty = val(m[2] ?? m[3]);
    o.currency ||= (([c]) => (c ? CUR[c.toUpperCase()] || c.toUpperCase() : null))(/(?:USD|AUD|EUR|GBP|CAD|BRL|NZD|SGD|CHF|INR|JPY|(?:US|A|R|C|NZ|S)?\$|€|£|₹|¥)/i.exec(m[0]) || []);
    const tail = /^\s*=\s*(?:USD|US\$|\$|€|£)\s*(\d[\d,]*(?:\.\d+)?)/i.exec(text.slice(m.index + m[0].length));
    o.lines.push({ side: inv > po ? 'invoice' : 'po', price, qty, total: n2(price * qty), stated: tail ? val(tail[1]) : null });
    spans.push([m.index, m.index + m[0].length + (tail ? tail[0].length : 0)]);
  }
  let prev = 0; MONEY.lastIndex = 0;
  while ((m = MONEY.exec(text))) {
    const end = m.index + m[0].length;
    const cur = String(m[1] || m[5]).toUpperCase(); const v = val(m[2] ?? m[4]) * (MULT[(m[3] || '').toLowerCase()] || 1);
    o.currency ||= CUR[cur] || cur;
    if (!spans.some(([a, b]) => m.index >= a && m.index < b)) {
      const cut = Math.max(prev, text.slice(0, m.index).search(/[.;](?=\s)[^.;]*$/) + 1);
      const next = text.slice(end).search(/[.;](?=\s|$)|\$|€|£/);
      const role = roleOf(text.slice(Math.max(cut, m.index - 80), m.index), next < 0 ? text.slice(end) : text.slice(end, end + next));
      o.money.push({ value: v, role, at: m.index, quote: text.slice(Math.max(cut, m.index - 30), end).trim() });
    }
    prev = end;
  }
  // "The budget is 1028": a figure with no currency sign, named as the budget
  if (o.currency && !o.money.some((x) => x.role === 'budget') && (m = /\bbudget\s+(?:is|of|=|:)\s*(\d[\d,]*(?:\.\d+)?)\b(?!\s*%)(?!-\d)/i.exec(text))) o.money.push({ value: val(m[1]), role: 'budget', at: m.index, quote: m[0] });
  prev = 0; DATE.lastIndex = 0; const found = [];
  while ((m = DATE.exec(text))) {
    const y = m[1] || m[6] || m[9] || null, mo = m[1] ? +m[2] - 1 : MON.indexOf((m[5] || m[7]).toLowerCase()), d = +(m[3] || m[4] || m[8]);
    if (mo < 0 || mo > 11 || d < 1 || d > 31) continue;
    const before = text.slice(Math.max(prev, m.index - 45), m.index);
    const cues = [['invoice', /\binvoice\w*/gi], ['received', /\b(receiv\w*|receipt|delivered)\b/gi], ['due', /\b(due|deliver(?:y|ed)? by|requesting delivery|requested delivery|delivery date|delivery|needed by|ship by)\b/gi], ['po', /\b(po|purchase order|order(?:ed)?|issued|raised)\b/gi]];
    let role = null, at = -1;
    for (const [r, re] of cues) for (const c of before.matchAll(re)) if (c.index > at) { at = c.index; role = r; }
    found.push({ y: y ? +y : null, mo, d, role }); prev = m.index + m[0].length;
  }
  // dates with no year are read in one year, and only compared with each other
  const year = found.find((x) => x.y)?.y ?? 2026;
  o.dates = found.filter((x) => x.role).map((x) => ({ role: x.role, t: Date.UTC(x.y ?? year, x.mo, x.d), text: x.y ? iso(Date.UTC(x.y, x.mo, x.d)) : `${x.d} ${MON[x.mo][0].toUpperCase()}${MON[x.mo].slice(1)}` }));
  if ((m = /lead[- ]?time\s+(?:of|is|:)?\s*(\d+)\s*(?:calendar\s+|business\s+)?(day|week)s?|(\d+)[- ](?:calendar[- ])?(day|week)s?\s+lead[- ]?time/i.exec(text))) o.leadDays = +(m[1] || m[3]) * (/week/i.test(m[2] || m[4]) ? 7 : 1);
  if ((m = /(\d+(?:\.\d+)?)\s*%\s*(?:price\s+)?(?:variance|tolerance)|toleranc\w*[^.%]{0,30}?(\d+(?:\.\d+)?)\s*%/i.exec(text))) o.tolerance = +(m[1] || m[2]);
  for (const [k, re] of [['received', /\b(?:receipt|received|goods receipt|grn)\s*:?\s*(?:of\s+|for\s+)?(\d[\d,]*)\s*(?:units?|pcs|items|pieces)?\b(?!\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|-))/i], ['ordered', /\bordered\s*:?\s*(\d[\d,]*)\s*(?:units?|pcs|items|pieces)\b|\b(?:po|purchase order)\s+(?:for|of)\s+(\d[\d,]*)\s*(?:units?|pcs|items|pieces)\b/i], ['invoiced', /\b(?:invoiced|billed)\s*:?\s*(?:for\s+)?(\d[\d,]*)\s*(?:units?|pcs|items|pieces)\b/i]]) if ((m = re.exec(text))) o.qty[k] = val(m[1] ?? m[2]);
  return o;
}

// Every check the stated figures allow. Returns null when the question states nothing that can be compared.
// figuresOnly: say only whether the question states figures that can be compared (used to tell an order question from a supplier question).
export function checkStated(question, asked = {}, { figuresOnly = false } = {}) {
  const o = readOrder(question), c = [], cur = o.currency || 'USD';
  const pick = (role) => o.money.find((x) => x.role === role)?.value ?? null;
  const rec = recordIn(o.text), st = statusIn(o.text, rec), paid = pick('paid'), notes = [];
  const poLine = o.lines.find((l) => l.side === 'po'), invLine = o.lines.find((l) => l.side === 'invoice');
  const po = pick('po') ?? poLine?.total ?? null, inv = pick('invoice') ?? invLine?.total ?? null;
  const cap = pick('cap'), used = pick('committed'), ceiling = pick('ceiling'), avail = pick('available') ?? (pick('budget') != null && used != null && cap == null ? n2(pick('budget') - used) : null);
  const add = (check, ok, status, say) => c.push({ check, ok, status, say });
  // "a permissible overrun of 5%": the budget may be passed by that much
  const over = /\boverrun\b[^.;%]{0,60}?(\d+(?:\.\d+)?)\s*%/i.exec(o.text), slack = over ? +over[1] : 0;
  // "line authority is 342.50 per case inclusive": judged on the unit price
  const auth = /\bauthority\s+(?:is|of|:)\s*(?:[A-Z]{3}|[$€£])?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:per|a|each)\s+(?:case|unit|item|line|box|piece|kit)s?\b/i.exec(o.text);
  if (auth && poLine) { const l = val(auth[1]), strict = /\b(?:exclusive|strictly (?:under|below)|less than)\b/i.test(o.text.slice(auth.index, auth.index + auth[0].length + 20)), ok = strict ? poLine.price < l : poLine.price <= l; add('unit authority', ok, 'approval_missing', `${cash(poLine.price, cur)} each is ${ok ? 'within' : 'over'} the authority of ${cash(l, cur)} each`); }
  // "3480 plus a 10% fee; no new approval only if the additions are strictly under 10%"
  const plus = /\bplus\s+(?:an?\s+)?(?:[a-z-]+\s+){0,2}(\d+(?:\.\d+)?)\s*%\s+(?:[a-z-]+\s+){0,3}(?:fee|surcharge|levy|tax|freight|charge|duty)\b/i.exec(o.text), room = /\b(strictly under|strictly below|under|below|less than|at most|no more than|not more than|up to)\s+(\d+(?:\.\d+)?)\s*%/i.exec(o.text);
  const baseAmt = po ?? o.money[0]?.value ?? null; let grown = null;
  if (plus && room && baseAmt != null && /\bapproval\b/i.test(o.text)) {
    grown = n2(baseAmt * (1 + +plus[1] / 100)); const strict = !/most|more|up to/i.test(room[1]), ok = strict ? +plus[1] < +room[2] : +plus[1] <= +room[2];
    add('approval after additions', ok, 'approval_missing', `the total is ${cash(grown, cur)} (${cash(baseAmt, cur)} plus ${plus[1]}%), and additions of ${plus[1]}% are ${ok ? '' : 'not '}${room[1].toLowerCase()} ${room[2]}%, so ${ok ? 'the earlier approval still covers it' : 'a new approval is needed before release'}`);
  }
  for (const l of o.lines) if (l.stated != null && Math.abs(l.stated - l.total) > 0.01) add('line arithmetic', false, 'arithmetic_error', `the ${l.side === 'po' ? 'order' : 'invoice'} line says ${cash(l.stated, cur)} but ${l.qty} at ${cash(l.price, cur)} is ${cash(l.total, cur)}`);
  if (cap != null && (inv ?? po) != null) {
    const add1 = inv ?? po, sum = n2((used || 0) + add1), ok = sum <= cap;
    add('within cap', ok, 'over_cap', ok ? `${cash(sum, cur)} billed in total stays within the ${cash(cap, cur)} cap, leaving ${cash(n2(cap - sum), cur)}` : `${used ? `${cash(used, cur)} already released plus ${cash(add1, cur)} is ${cash(sum, cur)}` : cash(add1, cur)}, ${cash(n2(sum - cap), cur)} over the ${cash(cap, cur)} cap${used != null && cap - used >= 0 ? ` (${cash(n2(cap - used), cur)} was left)` : ''}`);
  }
  if (poLine && invLine) {
    const pct = (invLine.price - poLine.price) / poLine.price * 100, tol = o.tolerance ?? 0, ok = pct <= tol + 1e-9;
    add('unit price', ok, 'price_variance', `the invoiced unit price of ${cash(invLine.price, cur)} is ${pct === 0 ? 'the same as' : `${n2(Math.abs(pct))}% ${pct > 0 ? 'above' : 'below'}`} the ordered ${cash(poLine.price, cur)}${o.tolerance != null ? `, ${ok ? 'within' : 'outside'} the ${o.tolerance}% tolerance` : ''}${invLine.total !== poLine.total ? ` (invoice ${cash(invLine.total, cur)} against order ${cash(poLine.total, cur)}, a difference of ${cash(n2(Math.abs(invLine.total - poLine.total)), cur)})` : ''}`);
  } else if (po != null && inv != null && cap == null && paid != null) {
    const sum = n2(paid + inv), ok = sum <= po + 0.005;
    add('within order value', ok, 'over_billed', ok ? `${cash(paid, cur)} already paid plus the invoice of ${cash(inv, cur)} is ${cash(sum, cur)}, within the order of ${cash(po, cur)}` : `${cash(paid, cur)} already paid plus the invoice of ${cash(inv, cur)} is ${cash(sum, cur)}, ${cash(n2(sum - po), cur)} over the order of ${cash(po, cur)}`);
  } else if (po != null && inv != null && cap == null && !(st?.cls === 'closed')) {
    const diff = n2(inv - po), pct = Math.abs(diff) / po * 100, ok = diff === 0 || (o.tolerance != null && pct <= o.tolerance + 1e-9);
    add('invoice amount', ok, 'amount_mismatch', diff === 0 ? `order and invoice are both ${cash(po, cur)}` : `the invoice of ${cash(inv, cur)} is ${cash(Math.abs(diff), cur)} (${n2(pct)}%) ${diff > 0 ? 'above' : 'below'} the order of ${cash(po, cur)}${o.tolerance != null ? `, ${ok ? 'within' : 'outside'} the ${o.tolerance}% tolerance` : ''}`);
  }
  const ordered = o.qty.ordered ?? poLine?.qty, billed = o.qty.invoiced ?? invLine?.qty, got = o.qty.received;
  if (billed != null && got != null) add('quantity received', billed <= got, 'quantity_mismatch', billed <= got ? `${got} units were received for ${billed} invoiced` : `${billed} units are invoiced but only ${got} were received`);
  else if (ordered != null && got != null) add('quantity received', got >= ordered, 'quantity_mismatch', `${got} of ${ordered} ordered units were received`);
  if (ordered != null && billed != null && billed > ordered) add('quantity ordered', false, 'quantity_mismatch', `${billed} units are invoiced against ${ordered} ordered`);
  if (po != null && avail != null) add('within budget', po <= avail, 'over_budget', po <= avail ? `${cash(po, cur)} fits the ${cash(avail, cur)} still uncommitted` : `the order of ${cash(po, cur)} is ${cash(n2(po - avail), cur)} more than the ${cash(avail, cur)} still uncommitted`);
  else if (po != null && pick('budget') != null && used == null && cap == null) { const b = pick('budget'), top = n2(b * (1 + slack / 100)); if (slack && po > b) add('within budget', po <= top, 'over_budget', `the order of ${cash(po, cur)} is ${cash(n2(po - b), cur)} over the ${cash(b, cur)} budget and ${po <= top ? 'within' : `${cash(n2(po - top), cur)} over`} the ${cash(top, cur)} that a ${slack}% overrun allows`); else add('within budget', po <= b, 'over_budget', po <= b ? `${cash(po, cur)} is within the ${cash(b, cur)} budget` : `the order of ${cash(po, cur)} is ${cash(n2(po - b), cur)} more than the ${cash(b, cur)} budget`); }
  if (po != null && ceiling != null && po > ceiling) {
    const one = /\bonly\s+(?:the\s+)?([A-Z]{2,5}|\w+)(?:'s)?\s+(?:approval|sign[- ]?off|has approved|approved)/i.exec(o.text), both = /\b(joint|both|and)\b[^.;]{0,120}\b(sign[- ]?off|approval|cfo)\b/i.test(o.text);
    // "limit is 100,000 without board sign-off, which is recorded on 4 Dec": the higher sign-off is there
    const higher = /\b(?:without|unless|needs?|requires?)\s+(?:an?\s+|the\s+)?([a-z]+)\s+(?:sign[- ]?off|approval)\b,?\s+(?:which|and (?:it|that)|and this)\s+(?:is|was|has been)\s+(?:recorded|on file|obtained|given|granted)\b/i.exec(o.text);
    if (higher) add('approval authority', true, 'approval_missing', `the order of ${cash(po, cur)} is above the ${cash(ceiling, cur)} limit, but the ${higher[1]} sign-off that allows it is recorded`);
    else if (one || !/\bapproved by\b/i.test(o.text)) add('approval authority', false, 'approval_missing', `the order of ${cash(po, cur)} is above the ${cash(ceiling, cur)} approval ceiling${one ? ` and only ${one[1]} approval is recorded${both ? ', so the second required sign-off is missing' : ''}` : ''}`);
  }
  const on = (r) => o.dates.find((d) => d.role === r);
  if (on('po') && on('invoice')) { const ok = on('invoice').t >= on('po').t; add('invoice date', ok, 'invoice_before_order', ok ? `the invoice (${on('invoice').text}) follows the order (${on('po').text})` : `the invoice is dated ${on('invoice').text}, ${Math.round((on('po').t - on('invoice').t) / DAY)} days before the order of ${on('po').text}`); }
  if (on('due') && on('received')) { const ok = on('received').t <= on('due').t; add('delivery date', ok, 'late_delivery', ok ? `delivery on ${on('received').text} met the ${on('due').text} due date` : `delivery on ${on('received').text} was ${Math.round((on('received').t - on('due').t) / DAY)} days after the ${on('due').text} due date`); }
  if (o.leadDays != null && on('po') && on('due')) { const days = Math.round((on('due').t - on('po').t) / DAY), ok = days >= o.leadDays; add('lead time', ok, 'lead_time_conflict', ok ? `${days} days are allowed for a ${o.leadDays}-day lead time` : `delivery is asked for in ${days} days (${on('due').text}) but the contracted lead time is ${o.leadDays} days, so the earliest date is ${iso(on('po').t + o.leadDays * DAY)}`); }
  if (figuresOnly) return c.length ? { ok: c.every((x) => x.ok), checks: c } : null;
  // the record quoted in the question against what is asked about it
  let onRecord = false;
  if (rec) {
    const id = (x) => String(x || '').toUpperCase().replace(/^\s*#?(?:B?PO|PURCHASE ORDER)\b/, '').replace(/[^A-Z0-9]/g, '');
    const head = o.text.slice(0, rec.at), same = (a, b) => { const x = norm(a).split(' ').filter(Boolean), y = norm(b).split(' ').filter(Boolean); return x.length > 0 && y.length > 0 && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w))); };
    const cmp = (check, ok, yes, no) => { onRecord = true; add(check, ok, 'record_mismatch', ok ? yes : no); };
    if (rec.po && asked.po && id(asked.po)) cmp('order on record', id(rec.po) === id(asked.po), 'the record quoted carries this order number', `the record quoted is for order ${rec.po}, not ${asked.po}`);
    if (rec.vendor && asked.vendor) cmp('supplier on record', same(asked.vendor, rec.vendor), `supplier ${rec.vendor} as asked`, `the supplier on the record is ${rec.vendor}, not ${asked.vendor}`);
    MONEY.lastIndex = 0; const rm = rec.amount ? MONEY.exec(rec.amount) : null; MONEY.lastIndex = 0;
    const num = (m) => val(m[2] ?? m[4]) * (MULT[(m[3] || '').toLowerCase()] || 1);
    // the amount asked about is one stated before the record as the order's own, never an invoice, a payment or a limit
    const hm = o.money.find((x) => x.at < rec.at && (x.role === 'po' || x.role == null));
    const want = hm ? hm.value : asked.amount != null && asked.amount !== '' && Number.isFinite(Number(asked.amount)) ? Number(asked.amount) : null;
    const have = rm ? num(rm) : rec.amount && /^\d[\d,]*(?:\.\d+)?$/.test(rec.amount) ? val(rec.amount) : null;
    if (want != null && have != null) cmp('amount on record', Math.abs(want - have) <= 0.005, `amount ${cash(have, cur)} as asked`, `the amount on the record is ${cash(have, cur)}, not ${cash(want, cur)}`);
    const dm = /\b(?:[Dd]epartment|[Dd]ept\.?|DEPARTMENT|DEPT)\s+([A-Z0-9][A-Za-z0-9&/-]*(?:\s+[A-Z&][A-Za-z0-9&/-]*){0,3})/.exec(head);
    if (dm && rec.department) cmp('department on record', norm(dm[1]) === norm(rec.department), `department ${rec.department} as asked`, `the department on the record is ${rec.department}, not ${dm[1]}`);
    else if (rec.department && rec.department.length > 2 && head.toUpperCase().includes(rec.department.toUpperCase())) cmp('department on record', true, `department ${rec.department} as asked`, '');
    else if (rec.department && /\b(?:department|dept)\b/i.test(head)) notes.push(`Department on the record: ${rec.department}.`);
  }
  // the order's recorded state
  const outside = st ? o.text.slice(0, st.span[0]) + ' ' + o.text.slice(st.span[1]) : o.text;
  const asksApproval = /\b(?:is|was|been|confirm\w*|whether|if|verif\w*|check\w*)\b[^.?!]{0,80}\bapproved\b|\bapproved\s*\?|\bapproval status\b/i.test(outside);
  const asksGo = asksApproval || /\b(releas\w*|proceed|pay|payable|payment|valid)\b/i.test(outside);
  if (st) {
    const bill = inv != null || /\b(?:new|another|further|additional|second)\s+(?:release\s+)?(?:invoice|bill|payment|release)\b|\binvoice\b[^.;]{0,40}\b(?:arrives|arrived|received|submitted|comes in)\b/i.test(o.text);
    if (st.cls === 'pending' || st.cls === 'rejected') add('order status', false, 'not_approved', `the record gives its status as ${st.say}${/\b(not|un)\s?approved/.test(st.say) ? '' : ', not approved'}`);
    else if (st.cls === 'cancelled') add('order status', false, 'order_cancelled', `the record gives its status as ${st.say}, so nothing can be released or paid against it`);
    else if (st.cls === 'hold') add('order status', false, 'order_on_hold', `the record gives its status as ${st.say}, so nothing can be released or paid against it until that is lifted`);
    else if (st.cls === 'expired') add('order status', false, 'order_expired', `the record gives its status as ${st.say}, so nothing can be released or paid against it`);
    else if (st.cls === 'closed' && bill) add('order status', false, 'order_closed', `the order is recorded as ${st.say}${paid != null ? `, with ${cash(paid, cur)} already paid` : ''}, so ${inv != null ? `a further invoice of ${cash(inv, cur)}` : 'a further invoice'} has no open balance on it and cannot be matched to this order`);
    else if (st.cls === 'approved' && asksGo) add('order status', true, 'not_approved', `the record gives its status as ${st.say}`);
    else notes.push(`Recorded status: ${st.say}${st.cls === 'closed' && /\b(?:releas\w*|make|send|before)\b[^.?!]{0,20}\bpay\w*/i.test(outside) ? ', so nothing more should be paid on it until someone confirms a balance is still open' : ''}.`);
  }
  // one person raised the order and approved it
  const who = (re) => { const m = re.exec(o.text); return m ? m[1].trim() : null; }, PERSON = '(?:the\\s+)?(?:same\\s+)?(?:[Uu]ser(?:\\s*[Ii][Dd])?\\s*)?[:=]?\\s*["\'‘“]?([A-Za-z][\\w@-]*(?:\\.[A-Za-z][\\w@-]*)*(?:\\s+[A-Z][\\w-]+)?)';
  const maker = who(new RegExp(`\\b(?:created|raised|requested|submitted|entered|prepared)\\s+by\\s+${PERSON}`)), signer = who(new RegExp(`\\bapproved\\s+by\\s+${PERSON}`));
  if (maker && signer && maker.toLowerCase() === signer.toLowerCase() && !/^(?:a|an|the|user|same|procurement|finance|management)$/i.test(maker)) {
    const bank = new RegExp(`\\bbank (?:account|details)\\b[^.;]{0,60}\\bby\\s+["'‘“]?${maker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(o.text);
    add('segregation of duties', false, 'segregation_of_duties', `${maker} both raised the order and approved it${bank ? ', and also changed the supplier\'s bank details' : ''}, which breaks segregation of duties, so it needs an independent approver${bank ? ' and the bank change confirmed with the supplier' : ''} before release`);
  }
  if (!c.length) return null;
  const bad = c.filter((x) => !x.ok);
  // figures can agree while the question also states something that undoes them; that is left open, never passed
  const flag = bad.length ? null : flagIn(o.text, st);
  // an approval question is settled only by a stated approval, never by figures that happen to agree
  const open = !bad.length && !flag && asksApproval && !(st && st.cls === 'approved');
  if (open) return { ok: null, status: 'approval_not_stated', checks: c, say: c.map((x) => x.say), amount: grown ?? po ?? inv, currency: cur, flag: null, open, notes, basis: onRecord ? 'the record quoted in the question' : 'the figures stated in the question', yesNo: false };
  return { ok: bad.length ? false : flag ? null : true, status: bad.length ? bad[0].status : flag ? 'needs_review' : onRecord ? 'matches_record' : 'matches_stated_figures', checks: c, say: (bad.length ? bad : c).map((x) => x.say), amount: grown ?? po ?? inv, currency: cur, flag, notes, basis: onRecord ? 'the record quoted in the question' : 'the figures stated in the question', yesNo: /\byes or no\b|\byes\/no\b/i.test(o.text) };
}

// "approval limit is $5,000. Three POs ($4,900, $4,900, $4,900) on the same day to the same vendor for one engagement"
const SIGN = { USD: 'US$', AUD: 'A$', CAD: 'C$', NZD: 'NZ$', SGD: 'S$', EUR: '€', GBP: '£' }, MANY = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
export function splitOrders(question) {
  const t = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').slice(0, 6000).replace(/\b(USD|AUD|CAD|NZD|SGD|EUR|GBP)\s?(?=\d)/g, (_, c) => SIGN[c]).replace(/(\d[\d,.]*)\s?(USD|AUD|CAD|NZD|SGD|EUR|GBP)\b/g, (_, v, c) => SIGN[c] + v), M = '((?:US|NZ|A|C|S)?\\$|€|£)\\s?(\\d[\\d,]*(?:\\.\\d+)?)(k\\b)?', re = (x) => new RegExp(x, 'i').exec(t);
  const lim = re(`\\b(?:limit|threshold|authority|ceiling)\\b[^.;$€£]{0,30}?${M}`) || re(`\\b(?:over|above|exceeding|more than)\\s+${M}[^.;$€£]{0,40}\\b(?:needs?|requires?)\\b[^.;$€£]{0,40}\\b(?:approv|sign)`), one = /\b(?:same (?:vendor|supplier)|one (?:vendor|supplier)|single (?:vendor|supplier))\b/i.test(t);
  const list = /\b(?:POs|purchase orders|orders)\b[^.;$€£]{0,30}?((?:(?:US|NZ|A|C|S)?[$€£]\s?\d[\d,]*(?:\.\d+)?k?\s*(?:,\s*(?:and\s+)?|and\s+|\+\s*)?){2,})/i.exec(t), N = `\\b(${Object.keys(MANY).join('|')}|\\d{1,2})\\s+(?:[a-z-]+\\s+){0,2}?(?:POs|purchase orders|orders)\\b[^.;$€£]{0,40}?`, each = list ? null : re(`${N}${M}\\s*(?:each|apiece)\\b`) || re(`${N}\\beach\\b[^.;$€£]{0,20}?${M}`);
  if (!lim || !(list || each) || !one) return null; const num = (s) => val(s.replace(/[^\d.,]/g, '').replace(/,$/, '')) * (/k\s*$/i.test(s) ? 1000 : 1), cap = num(lim[2] + (lim[3] || '')), parts = list ? list[1].match(/[$€£]\s?\d[\d,]*(?:\.\d+)?k?/gi).map(num) : Array(MANY[each[1].toLowerCase()] ?? +each[1]).fill(num(each[3] + (each[4] || ''))), paid = list ? /(?:US|NZ|A|C|S)?[$€£]/.exec(list[1])[0] : each[2], sum = n2(parts.reduce((a, b) => a + b, 0)), cur = CUR[lim[1]]; if (!(cap > 0) || parts.length < 2 || CUR[paid] !== cur || parts.some((x) => x > cap) || sum <= cap) return null;
  const why = [/\bsame[- ]day\b/i.test(t) && 'the same day', 'the same supplier', /\b(?:one|same|single|sequential)\b[^.;]{0,40}\b(?:engagement|project|job|service|work|scope|contract)\b/i.test(t) && 'one piece of work'].filter(Boolean), sure = why.length > 1;
  return { kind: 'notice', verified: sure ? false : null, status: 'split_order', amount: sum, currency: cur, checks: [{ check: 'approval authority', ok: false, found: `${cash(sum, cur)} against ${cash(cap, cur)}` }], basis: 'the figures stated in the question', answer: `NOT VERIFIED: ${sure ? 'this is a split order' : 'this may be a split order'}. The ${parts.length} orders of ${[...new Set(parts)].map((x) => cash(x, cur)).join(', ')} are each within the ${cash(cap, cur)} approval limit, but together they come to ${cash(sum, cur)}, ${cash(n2(sum - cap), cur)} over it, and they share ${why.join(', ')}. ${sure ? 'Judge them as one purchase' : 'Find out whether they are one purchase, and if so judge them together'}: hold all ${parts.length}, combine them into one order, and get the approval that ${cash(sum, cur)} needs. Record it as a control exception and look at earlier orders to this supplier for the same pattern. Intent is not shown by the figures alone.` };
}

// One purchase order question: the public award register when the number is a US federal award, otherwise the stated figures.
// Several orders named with their amounts, an approval limit for each order, and perhaps a ceiling with what is already used:
// the orders are added up and set against the limit and against what the ceiling still leaves.
const QM = '(INR|Rs\\.?|₹|USD|US\\$|EUR|GBP|AED|SGD|AUD|CAD|CHF|[$€£])\\s?(\\d[\\d,]*(?:\\.\\d+)?)';
export function splitQuota(text, asked) {
  const t = String(text || ''), n = (x) => +String(x).replace(/,/g, ''), cur = (c) => (/^(?:Rs\.?|₹)$/i.test(c) ? 'INR' : { $: 'USD', US$: 'USD', '€': 'EUR', '£': 'GBP' }[c] || c.toUpperCase());
  const orders = [...t.matchAll(new RegExp(`\\b(PO[-#]?[\\w-]*\\d[\\w-]*)\\s+(?:for|of|at|worth|valued\\s+at|:|=)\\s+${QM}`, 'g'))].map((m) => ({ id: m[1], amount: n(m[3]), cur: cur(m[2]) })).filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i); if (orders.length < 2) return null;
  const lm = new RegExp(`\\b(?:DOA|approval|sign-?off|authori[sz]ation|approver(?:'s)?|signing)\\s+(?:limit|ceiling|authority)[^.;)]{0,24}?${QM}`, 'i').exec(t); if (!lm) return null;
  const C = orders[0].cur, L = n(lm[2]), lakh = /\b\d{1,2},\d{2},\d{3}\b/.test(t), say = (x) => `${C} ${x.toLocaleString(lakh ? 'en-IN' : 'en-US')}`, sum = orders.reduce((a, x) => a + x.amount, 0);
  const under = orders.every((x) => x.amount <= L), split = under && sum > L, mine = orders.find((x) => asked && x.id.toLowerCase() === String(asked).toLowerCase()) || orders.at(-1);
  if (under && !split) return { ok: true, amount: mine.amount, currency: C, checks: [{ check: 'approval limit', ok: true, found: `${say(mine.amount)} against ${say(L)}` }, { check: 'split order', ok: true, found: `${orders.length} orders, ${say(sum)} together` }], answer: `VERIFIED on the stated figures: ${mine.id} (${say(mine.amount)}) is within the ${say(L)} approval limit, and the ${orders.length} orders named (${orders.map((x) => `${x.id} ${say(x.amount)}`).join(', ')}) come to ${say(sum)} together, still inside that limit, so adding them up does not call for a higher approval. Whether the order exists and is approved in the system is not shown by the question.` };
  if (!split) return null;
  const qm = new RegExp(`\\b(?:quota|ceiling|cap|blanket|budget)[^.;)]{0,40}?(?:=|:|\\bof\\b|\\bis\\b)\\s*${QM}`, 'i').exec(t), um = new RegExp(`\\b(?:utili[sz]ed|used|consumed|committed|spent|drawn)[^.;)]{0,40}?(?:=|:|\\bof\\b|\\bis\\b)\\s*${QM}`, 'i').exec(t), Q = qm ? n(qm[2]) : null, U = um ? n(um[2]) : null, free = Q != null && U != null ? Q - U : null;
  const win = /\bwithin\s+(?:an?\s+)?(\d+)[- ]?(minute|hour|day)s?\b/i.exec(t), buyer = (/\bbuyer(?:\s+ID)?\s+([\w.-]*\d[\w.-]*|[A-Z][\w.-]+)/.exec(t) || [])[1], same = [buyer ? `by the same buyer (${buyer})` : /\bsame\s+(?:buyer|requester|user)\b/i.test(t) ? 'by the same buyer' : null, win ? `within ${win[1]} ${win[2]}${+win[1] === 1 ? '' : 's'}` : /\bsame\s+day\b/i.test(t) ? 'on the same day' : null, /\bsame\s+WBS\b/i.test(t) ? 'under the same WBS element' : /\bsame\s+(?:vendor|supplier)\b/i.test(t) ? 'to the same supplier' : null].filter(Boolean).join(', ');
  const me = orders.find((x) => asked && x.id.toLowerCase() === String(asked).toLowerCase()) || orders.at(-1), list = orders.map((x) => `${x.id} (${say(x.amount)})`).join(' and ');
  const one = `(1) Split order: ${list} were raised${same ? ` ${same}` : ''}, each at or under the ${say(L)} limit of the approver, and together they come to ${say(sum)}, ${say(sum - L)} over that limit. Judged as one purchase they need the approval that ${say(sum)} requires, not ${orders.length} sign-offs at the lower level.`;
  let two = '', over = null; if (free != null) { let left = free; const steps = orders.map((x) => { left -= x.amount; return left >= 0 ? `${x.id} takes ${say(x.amount)} and leaves ${say(left)}` : `${x.id} then goes ${say(-left)} over the ceiling`; }); over = sum - free;
    two = over > 0 ? ` (2) Ceiling: ${say(Q)} is allowed and ${say(U)} was already used, so ${say(free)} was free. ${steps.join('; ')} (${say(U + sum)} against ${say(Q)}).` : ` (2) Ceiling: ${say(Q)} is allowed and ${say(U)} was already used, so ${say(free)} was free; the ${orders.length} orders take ${say(sum)} and stay inside it.`; }
  return { amount: me.amount, currency: C, checks: [{ check: 'split order', ok: false, found: `${orders.length} orders, ${say(sum)} together, limit ${say(L)} each` }, ...(free != null ? [{ check: 'ceiling', ok: !(over > 0), found: `${say(free)} free, ${say(sum)} ordered` }] : [])],
    answer: `NOT VERIFIED: ${me.id} is part of a split order${over > 0 ? ', and it breaks the ceiling' : ''}. ${one}${two} Hold ${me.id}, review ${orders.filter((x) => x !== me).map((x) => x.id).join(' and ')} with it, combine them into one order for the right approval${over > 0 ? ', and get the ceiling raised or the order cut before release' : ''}. Record it as a control exception and look at earlier orders by this buyer for the same pattern. The figures show the pattern, not the intent.` };
}

// An order between two companies of one group: the price is a transfer price. What the stated figures give is worked out, and the rest is named as what to check.
export function interco(text, total, currency = 'USD') {
  const t = String(text || ''); if (!/\binter-?company\b|\btransfer[- ]pric\w+|\barm['’]?s[- ]length\b|\bcost[- ]plus\b/i.test(t)) return '';
  const pct = +((/\bcost[- ]plus\s*(?:of\s*|at\s*|:\s*)?(\d{1,2}(?:\.\d+)?)\s*%/i.exec(t) || /(\d{1,2}(?:\.\d+)?)\s*%\s*(?:mark-?up|cost[- ]plus)/i.exec(t) || [])[1] || 0), cond = (/\b(?:pricing\s+)?condition\s+(?:type\s+|record\s+)?([A-Z]{2,4}\d{1,2})\b/.exec(t) || [])[1], deal = (/\(([A-Z]{3,6})\)/.exec(t.replace(/\((?:[A-Z]{3})\)/g, (m) => (/EUR|USD|GBP|INR|JPY|CHF/.test(m) ? '' : m))) || [])[1];
  const sum = pct && total ? ` At cost plus ${pct}%, a total of ${cash(total, currency)} means a cost base of ${cash(Math.round(total / (1 + pct / 100) * 100) / 100, currency)} and a mark-up of ${cash(Math.round((total - total / (1 + pct / 100)) * 100) / 100, currency)}; the seller's costed bill of materials should show that base.` : '';
  return ` BETWEEN TWO COMPANIES OF ONE GROUP, the price is a transfer price.${sum} Cost plus is one of the five methods the OECD Transfer Pricing Guidelines accept (Chapter II)${pct ? `; whether ${pct}% is arm's length` : '; whether the mark-up is arm\'s length'} is shown by a benchmarking study of comparable independent suppliers, with the mark-up inside their range, kept in the group's transfer pricing file, and the tax rules of both countries apply. The group's intercompany agreement${deal ? ` (${deal})` : ''} and its ERP pricing records${cond ? ` (condition ${cond})` : ''} are internal and cannot be read from outside: confirm in the ERP that the ${cond ? `${cond} ` : ''}condition record for this material and these two company codes is valid on the order date and carries the agreed mark-up, and that the agreement covers this product and these two entities.`;
}

export async function checkOrder({ po_number, vendor, amount, question } = {}, { lookup = lookupAward } = {}) {
  const po = String(po_number || '').trim().slice(0, 80) || (/\b(?:PO|BPO|purchase order)\b[\s#:.-]*([A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*)/i.exec(question || '') || [])[1] || null;
  const askedVendor = String(vendor || '').trim().slice(0, 200) || null;
  const base = { kind: 'notice', po_number: po, verified: null, status: 'not_checked', amount: null, vendor: askedVendor, checks: [] };
  const ruled = !awardIn(po) && orderRule(question); if (ruled) return { ...base, ...ruled };
  const id = awardIn(po) || awardIn(question);
  if (id) {
    let a;
    try { a = await lookup(id); } catch (e) { const many = /more than one/.test(e.message); return { ...base, po_number: id, status: many ? 'ambiguous_number' : 'register_unavailable', source: US_SOURCE, answer: `NOT VERIFIED: ${id} reads as a US federal award number, but ${many ? 'the public register holds more than one award under it, so the parent contract number is needed' : 'the public award register did not answer just now, so it was not checked'}.` }; }
    if (!a) return { ...base, po_number: id, verified: false, status: 'not_found', source: US_SOURCE, answer: `NOT VERIFIED: no contract award numbered ${id} is in the public US federal award register (USAspending.gov).` };
    const checks = [{ check: 'award exists', ok: true, found: a.id }];
    // "UPTODATE, INC" can arrive cut to "INC": the name is then read back from the question, or left unchecked
    let named = askedVendor;
    if (named && !norm(named)) { const m = new RegExp(`([A-Za-z0-9][\\w&' -]*),?\\s+${named.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`).exec(String(question || '')); named = m && norm(m[1]) ? `${m[1].trim()}, ${named}` : null; }
    if (named) { const askedVendor = named, x = norm(askedVendor).split(' '), y = new Set(norm(a.supplier).split(' ')); checks.push({ check: 'supplier matches', ok: x.every((w) => y.has(w)), asked: askedVendor, found: a.supplier }); }
    const stated = readOrder(question).money.map((m) => m.value);
    const asked = stated.length ? stated : amount != null && amount !== '' && Number.isFinite(Number(amount)) ? [Number(amount)] : [];
    for (const v of [...new Set(asked)]) checks.push({ check: 'amount matches', ok: Math.abs(v - a.amount) <= 1, asked: v, found: a.amount });
    // "is it for laptops": held against the register's own description
    const use = /\b(?:is|was) (?:it|this|the order|the award) for ([a-z][a-z -]{2,40}?)(?=[,?.;]|\s+and\b|\s+at\b)/i.exec(String(question || ''));
    if (use && a.desc) { const w = (s) => String(s).toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2).map((x) => x.replace(/s$/, '')), d = w(a.desc); checks.push({ check: 'purpose matches', ok: w(use[1]).some((x) => d.some((y) => y.startsWith(x) || x.startsWith(y))), asked: use[1].trim(), found: String(a.desc).toLowerCase().slice(0, 120) }); }
    // "signed 2025-06-04": held against the register's own date of signing
    const on = /\b(?:signed|awarded|obligated|issued)\s+(?:on\s+)?(20\d\d-\d\d-\d\d)\b/i.exec(String(question || ''))?.[1]; if (on && a.signed) checks.push({ check: 'date signed matches', ok: on === a.signed, asked: on, found: a.signed });
    const bad = checks.filter((k) => !k.ok), ok = !bad.length;
    const facts = `${a.supplier}, ${cash(a.amount)}, ${[a.agency, a.office].filter((x, i, l) => x && l.indexOf(x) === i).join(' / ')}, ${a.signed ? `signed ${a.signed}, running ` : ''}${a.start || 'start not given'} to ${a.end || 'end not given'}${a.desc ? `, for ${String(a.desc).toLowerCase().slice(0, 120)}` : ''}`;
    return { ...base, po_number: id, verified: ok, status: ok ? 'published' : bad[0].check === 'supplier matches' ? 'supplier_mismatch' : bad[0].check === 'purpose matches' ? 'purpose_mismatch' : bad[0].check === 'date signed matches' ? 'date_mismatch' : 'amount_mismatch', amount: a.amount, vendor: a.supplier, currency: 'USD', checks, source: US_SOURCE, source_url: a.url,
      answer: ok ? `VERIFIED: award ${id} is in the US federal award register: ${facts}.`
        : `NOT VERIFIED: award ${id} exists, but ${bad.map((k) => (k.check === 'supplier matches' ? `the supplier on record is ${k.found}, not ${k.asked}` : k.check === 'date signed matches' ? `the register gives ${k.found} as the date signed, not ${k.asked}` : k.check === 'purpose matches' ? `the register describes it as "${k.found}", which does not mention ${k.asked}` : `the amount on record is ${cash(k.found)}, not ${cash(k.asked)}`)).join(' and ')}. On record: ${facts}.` };
  }
  const what = po ? `order ${po}` : 'this order';
  const head = readOrder(String(question || '').split(/\bHEADER,/)[0]), sheet = orderSheet(question, { currency: head.currency || 'USD', amount: head.money[0]?.value ?? null });
  if (sheet) return { ...base, verified: sheet.ok, status: sheet.status, amount: sheet.amount, currency: head.currency || 'USD', checks: sheet.checks.map(({ check, ok, say }) => ({ check, ok, found: say })), basis: 'the record quoted in the question', answer: `${sheet.ok ? 'VERIFIED on the record quoted in the question' : 'NOT VERIFIED'}: for ${what}, ${sheet.say}` };
  const opening = readOrder(String(question || '').split(/\s::\s|\b[a-z]+(?:_[a-z]+)+["']?\s*[:=]|[{[]\s*"|<\w+>/i)[0]), ex = orderExtract(question, { po, currency: opening.currency || readOrder(question).currency || 'USD', amount: opening.money[0]?.value ?? null });
  if (ex) return { ...base, verified: ex.ok, status: ex.status, amount: ex.amount, vendor: ex.vendor || askedVendor, currency: opening.currency || 'USD', checks: ex.checks.map(({ check, ok, say }) => ({ check, ok, found: say })), basis: 'the record quoted in the question', answer: `${ex.ok ? 'VERIFIED on the record quoted in the question' : 'NOT VERIFIED'}: for ${what}, ${ex.say}` };
  // "ERP search for PO-2206 returns zero records": the order is not in the system, whatever else is offered as proof
  const gone = /\b(?:returns?|returned|finds?|found|shows?|gives?|has|have)\s+(?:zero|no|0)\s+(?:matching\s+)?(?:records?|results?|match(?:es)?|rows?|entr(?:y|ies))\b|\b(?:not found|does not exist|no such (?:order|po))\b[^.;?]{0,20}\b(?:in|on)\s+(?:the\s+)?(?:erp|system|ledger|register)\b/i.exec(String(question || ''));
  if (gone && /\b(?:erp|system|ledger|register|search|lookup|query)\b/i.test(question) && !/\b(?:duplicat\w*|invoice|receipt|payment|dispute)\b[^.;]{0,40}$/i.test(String(question).slice(0, gone.index)) && stated(String(question), gone.index, false)) {
    const paper = /\b(?:pdf|e-?mail(?:ed)?|scan\w*|photo\w*|screenshot|paper copy)\b/i.test(question);
    return { ...base, verified: false, status: 'not_found', checks: [{ check: 'order on record', ok: false, found: 'no record' }], basis: 'the record quoted in the question', answer: `NOT VERIFIED: the search quoted in the question found no record of ${what}, so the order is not in the system${paper ? ', and a document sent by the supplier does not prove that it was ever raised or approved' : ''}. Nothing should be released or paid on it until procurement confirms it.` };
  }
  const fromRecord = (quoted) => { const { say, check, ...q } = quoted; return { ...base, ...q, currency: q.currency || null, checks: (q.checks || [{ check, ok: q.verified, say }]).map(({ check, ok, say }) => ({ check, ok, found: say })), basis: 'the record quoted in the question' }; };
  const quoted = quotedOrder(question, { po, vendor: askedVendor }, readOrder(question));
  if (quoted) return fromRecord(quoted);
  const s = checkStated(question, { po, vendor: askedVendor, amount });
  if (s) {
    const tail = s.notes.length ? ` ${s.notes.join(' ')}` : '';
    const answer = s.open ? `NOT VERIFIED: for ${what}, ${s.say.join('; ')}, but nothing given says the order has been approved, so that is not confirmed.${tail}`
      : s.ok === null ? `NOT VERIFIED: for ${what}, ${s.say.join('; ')}, but the question also says "${s.flag}", which these figures do not settle, so it is left for a person to decide.${tail}`
      : `${s.ok ? `VERIFIED on ${s.basis === 'the record quoted in the question' ? s.basis : 'the stated figures'}` : 'NOT VERIFIED'}: ${s.yesNo ? `${s.ok ? 'yes' : 'no'}, ` : ''}for ${what}, ${s.say.join('; ')}.${tail}`;
    return { ...base, verified: s.ok, status: s.status, amount: s.amount ?? null, currency: s.currency, checks: s.checks.map(({ check, ok, say }) => ({ check, ok, found: say })), basis: s.basis, answer };
  }
  const total = askedTotal(question, { po, vendor: askedVendor }, readOrder(question));
  if (total) return fromRecord(total);
  // nothing could be compared: say what was given, and never call it missing when it was stated
  const o = readOrder(question), flag = flagIn(o.text, null, true), given = o.money[0] ? cash(o.money[0].value, o.currency || 'USD') : null;
  if (flag) return { ...base, status: 'needs_review', amount: null, answer: `NOT VERIFIED: for ${what}${askedVendor ? ` (${askedVendor})` : ''}, the question says "${flag}" and nothing else given settles that, so it cannot be confirmed or released on what is given.` };
  const sq = splitQuota(question, po); if (sq) return { ...base, verified: !!sq.ok, status: sq.ok ? 'matches_stated_figures' : 'split_order', amount: sq.amount, currency: sq.currency, checks: sq.checks, answer: sq.answer };
  const ic = interco(question, o.money[0]?.value, o.currency || 'USD');
  if (given) return { ...base, status: 'details_missing', answer: `NOT VERIFIED: the question gives an amount (${given}) for ${what}${askedVendor ? ` (${askedVendor})` : ''} but no invoice, receipt, limit or approval record to check it against, and its number is not one a public register holds, so it cannot be confirmed or released on what is given.${ic}` };
  return { ...base, status: 'details_missing', answer: `NOT VERIFIED: the question gives no order amount, invoice, receipt or approval details for ${what}${askedVendor ? ` (${askedVendor})` : ''}, and its number is not one a public register holds, so it cannot be confirmed or released on what is given.${ic}` };
}
