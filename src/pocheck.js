// Purchase order checks that need no private ERP: a US federal award is looked up in the public award
// register (USAspending.gov, US Treasury), and an order whose figures are stated in the question is checked
// on those figures. Every number is copied from the question, read from the register, or worked out here.
const API = 'https://api.usaspending.gov/api/v2/search/spending_by_award/';
export const US_SOURCE = { name: 'USAspending.gov award register', publisher: 'US Department of the Treasury', url: 'https://www.usaspending.gov' };
const CONTRACTS = ['A', 'B', 'C', 'D'], VEHICLES = ['IDV_A', 'IDV_B', 'IDV_B_A', 'IDV_B_B', 'IDV_B_C', 'IDV_C', 'IDV_D', 'IDV_E'];
const FIELDS = ['Award ID', 'Recipient Name', 'Award Amount', 'Awarding Agency', 'Awarding Sub Agency', 'Start Date', 'End Date', 'Last Date to Order', 'Description', 'generated_internal_id'];

const LEGAL = /\b(inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|co|company|plc|gmbh|sarl|the)\b/g;
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(LEGAL, ' ').replace(/\s+/g, ' ').trim();
const n2 = (x) => Math.round(x * 100) / 100;
const cash = (x, cur) => { const s = x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }); return `${cur || 'USD'} ${s}`; };

// a US federal procurement instrument number: office code, two-digit year, instrument letter, serial
export const awardIn = (s) => { const m = /\b([A-Z0-9]{6})-?(\d{2})-?([A-HJ-NP-Z])-?([A-Z0-9]{4,8})\b/.exec(String(s || '').toUpperCase()); return m && /[A-Z]/.test(m[1]) && /\d/.test(m[4]) ? m.slice(1).join('') : null; };

const cache = new Map();
export async function lookupAward(id, { fetcher = fetch, now = Date.now() } = {}) {
  const hit = cache.get(id);
  if (hit && now - hit.at < 6 * 3600000) return hit.award;
  let award = null;
  for (const award_type_codes of [CONTRACTS, VEHICLES]) {
    const r = await fetcher(API, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(7000), body: JSON.stringify({ filters: { award_ids: [id], award_type_codes }, fields: FIELDS, limit: 10, page: 1 }) });
    if (!r.ok) throw new Error(`award register answered HTTP ${r.status}`);
    const rows = ((await r.json()).results || []).filter((x) => String(x['Award ID']).toUpperCase() === id);
    // the same number can sit under two parent contracts: then no single record is picked
    if (rows.length > 1) throw new Error('more than one award carries this number');
    if (rows.length) {
      const x = rows[0];
      award = { id, supplier: x['Recipient Name'], amount: x['Award Amount'], agency: x['Awarding Agency'], office: x['Awarding Sub Agency'], start: x['Start Date'] || null, end: x['End Date'] || x['Last Date to Order'] || null, desc: x.Description || null, url: `https://www.usaspending.gov/award/${encodeURIComponent(x.generated_internal_id)}` };
      break;
    }
  }
  if (cache.size > 500) cache.clear();
  cache.set(id, { at: now, award });
  return award;
}

// ---- reading an order from the question
const MONEY = /(?:(USD|AUD|EUR|GBP|CAD|US\$|A\$|\$|€|£)\s*(\d[\d,]*(?:\.\d+)?)\s*(million|thousand|m|k|bn|billion)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(USD|AUD|EUR|GBP|CAD)\b)/gi;
const CUR = { $: 'USD', 'US$': 'USD', 'A$': 'AUD', '€': 'EUR', '£': 'GBP' };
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
  ['invoice', /\b(invoiced?|bill(?:ed)?)\b/i],
  ['award', /\b(award|contract|record|register)\b/i],
  ['po', /\b(po|purchase order|order|notional)\b/i],
];
function roleOf(before, after) {
  let best = null;
  for (const [role, re] of ROLES) { const all = [...before.matchAll(new RegExp(re.source, 'gi'))]; if (all.length) { const at = all.at(-1).index; if (!best || at > best.at + 14) best = { role, at }; } }
  if (best) return best.role;
  for (const role of ['committed', 'available', 'cap', 'budget', 'invoice', 'po']) if (ROLES.find((r) => r[0] === role)[1].test(after.slice(0, 30))) return role;
  return null;
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = /\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/gi;
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

export function readOrder(question) {
  const text = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6000);
  const o = { text, money: [], lines: [], dates: [], qty: {}, tolerance: null, leadDays: null, currency: null };
  let m;
  // line arithmetic: "$48.00 × 150 = $7,200" or "150 × $52.00"
  const sym = '(?:USD|US\\$|\\$|€|£)\\s*';
  const lineRe = new RegExp(`${sym}(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:/unit|each|per unit)?\\s*[×x*@]\\s*(\\d[\\d,]*)|\\b(\\d[\\d,]*)\\s*(?:units?|pcs|items)?\\s*[×x*@]\\s*${sym}(\\d[\\d,]*(?:\\.\\d+)?)`, 'gi');
  const spans = [];
  while ((m = lineRe.exec(text))) {
    const head = text.slice(0, m.index), inv = Math.max(head.toLowerCase().lastIndexOf('invoice'), head.toLowerCase().lastIndexOf('billed')), po = Math.max(head.search(/\b(po|purchase order|ordered)\b(?!.*\b(po|purchase order|ordered)\b)/i), -1);
    const price = val(m[1] ?? m[4]), qty = val(m[2] ?? m[3]);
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
      o.money.push({ value: v, role, quote: text.slice(Math.max(cut, m.index - 30), end).trim() });
    }
    prev = end;
  }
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
export function checkStated(question) {
  const o = readOrder(question), c = [], cur = o.currency || 'USD';
  const pick = (role) => o.money.find((x) => x.role === role)?.value ?? null;
  const poLine = o.lines.find((l) => l.side === 'po'), invLine = o.lines.find((l) => l.side === 'invoice');
  const po = pick('po') ?? poLine?.total ?? null, inv = pick('invoice') ?? invLine?.total ?? null;
  const cap = pick('cap'), used = pick('committed'), ceiling = pick('ceiling'), avail = pick('available') ?? (pick('budget') != null && used != null && cap == null ? n2(pick('budget') - used) : null);
  const add = (check, ok, status, say) => c.push({ check, ok, status, say });
  for (const l of o.lines) if (l.stated != null && Math.abs(l.stated - l.total) > 0.01) add('line arithmetic', false, 'arithmetic_error', `the ${l.side === 'po' ? 'order' : 'invoice'} line says ${cash(l.stated, cur)} but ${l.qty} at ${cash(l.price, cur)} is ${cash(l.total, cur)}`);
  if (cap != null && (inv ?? po) != null) {
    const add1 = inv ?? po, sum = n2((used || 0) + add1), ok = sum <= cap;
    add('within cap', ok, 'over_cap', ok ? `${cash(sum, cur)} billed in total stays within the ${cash(cap, cur)} cap, leaving ${cash(n2(cap - sum), cur)}` : `${used ? `${cash(used, cur)} already released plus ${cash(add1, cur)} is ${cash(sum, cur)}` : cash(add1, cur)}, ${cash(n2(sum - cap), cur)} over the ${cash(cap, cur)} cap${used != null && cap - used >= 0 ? ` (${cash(n2(cap - used), cur)} was left)` : ''}`);
  }
  if (poLine && invLine) {
    const pct = (invLine.price - poLine.price) / poLine.price * 100, tol = o.tolerance ?? 0, ok = pct <= tol + 1e-9;
    add('unit price', ok, 'price_variance', `the invoiced unit price of ${cash(invLine.price, cur)} is ${pct === 0 ? 'the same as' : `${n2(Math.abs(pct))}% ${pct > 0 ? 'above' : 'below'}`} the ordered ${cash(poLine.price, cur)}${o.tolerance != null ? `, ${ok ? 'within' : 'outside'} the ${o.tolerance}% tolerance` : ''}${invLine.total !== poLine.total ? ` (invoice ${cash(invLine.total, cur)} against order ${cash(poLine.total, cur)}, a difference of ${cash(n2(Math.abs(invLine.total - poLine.total)), cur)})` : ''}`);
  } else if (po != null && inv != null && cap == null) {
    const diff = n2(inv - po), pct = Math.abs(diff) / po * 100, ok = diff === 0 || (o.tolerance != null && pct <= o.tolerance + 1e-9);
    add('invoice amount', ok, 'amount_mismatch', diff === 0 ? `order and invoice are both ${cash(po, cur)}` : `the invoice of ${cash(inv, cur)} is ${cash(Math.abs(diff), cur)} (${n2(pct)}%) ${diff > 0 ? 'above' : 'below'} the order of ${cash(po, cur)}${o.tolerance != null ? `, ${ok ? 'within' : 'outside'} the ${o.tolerance}% tolerance` : ''}`);
  }
  const ordered = o.qty.ordered ?? poLine?.qty, billed = o.qty.invoiced ?? invLine?.qty, got = o.qty.received;
  if (billed != null && got != null) add('quantity received', billed <= got, 'quantity_mismatch', billed <= got ? `${got} units were received for ${billed} invoiced` : `${billed} units are invoiced but only ${got} were received`);
  else if (ordered != null && got != null) add('quantity received', got >= ordered, 'quantity_mismatch', `${got} of ${ordered} ordered units were received`);
  if (ordered != null && billed != null && billed > ordered) add('quantity ordered', false, 'quantity_mismatch', `${billed} units are invoiced against ${ordered} ordered`);
  if (po != null && avail != null) add('within budget', po <= avail, 'over_budget', po <= avail ? `${cash(po, cur)} fits the ${cash(avail, cur)} still uncommitted` : `the order of ${cash(po, cur)} is ${cash(n2(po - avail), cur)} more than the ${cash(avail, cur)} still uncommitted`);
  if (po != null && ceiling != null && po > ceiling) {
    const one = /\bonly\s+(?:the\s+)?([A-Z]{2,5}|\w+)(?:'s)?\s+(?:approval|sign[- ]?off|has approved|approved)/i.exec(o.text), both = /\b(joint|both|and)\b[^.;]{0,120}\b(sign[- ]?off|approval|cfo)\b/i.test(o.text);
    if (one || !/\bapproved by\b/i.test(o.text)) add('approval authority', false, 'approval_missing', `the order of ${cash(po, cur)} is above the ${cash(ceiling, cur)} approval ceiling${one ? ` and only ${one[1]} approval is recorded${both ? ', so the second required sign-off is missing' : ''}` : ''}`);
  }
  const on = (r) => o.dates.find((d) => d.role === r);
  if (on('po') && on('invoice')) { const ok = on('invoice').t >= on('po').t; add('invoice date', ok, 'invoice_before_order', ok ? `the invoice (${on('invoice').text}) follows the order (${on('po').text})` : `the invoice is dated ${on('invoice').text}, ${Math.round((on('po').t - on('invoice').t) / DAY)} days before the order of ${on('po').text}`); }
  if (on('due') && on('received')) { const ok = on('received').t <= on('due').t; add('delivery date', ok, 'late_delivery', ok ? `delivery on ${on('received').text} met the ${on('due').text} due date` : `delivery on ${on('received').text} was ${Math.round((on('received').t - on('due').t) / DAY)} days after the ${on('due').text} due date`); }
  if (o.leadDays != null && on('po') && on('due')) { const days = Math.round((on('due').t - on('po').t) / DAY), ok = days >= o.leadDays; add('lead time', ok, 'lead_time_conflict', ok ? `${days} days are allowed for a ${o.leadDays}-day lead time` : `delivery is asked for in ${days} days (${on('due').text}) but the contracted lead time is ${o.leadDays} days, so the earliest date is ${iso(on('po').t + o.leadDays * DAY)}`); }
  if (!c.length) return null;
  const bad = c.filter((x) => !x.ok);
  return { ok: !bad.length, status: bad.length ? bad[0].status : 'matches_stated_figures', checks: c, say: (bad.length ? bad : c).map((x) => x.say), amount: po ?? inv, currency: cur };
}

// One purchase order question: the public award register when the number is a US federal award, otherwise the stated figures.
export async function checkOrder({ po_number, vendor, amount, question } = {}, { lookup = lookupAward } = {}) {
  const po = String(po_number || '').trim().slice(0, 80) || (/\b(?:PO|BPO|purchase order)\b[\s#:.-]*([A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*)/i.exec(question || '') || [])[1] || null;
  const askedVendor = String(vendor || '').trim().slice(0, 200) || null;
  const base = { kind: 'notice', po_number: po, verified: null, status: 'not_checked', amount: null, vendor: askedVendor, checks: [] };
  const id = awardIn(po) || awardIn(question);
  if (id) {
    let a;
    try { a = await lookup(id); } catch (e) { const many = /more than one/.test(e.message); return { ...base, po_number: id, status: many ? 'ambiguous_number' : 'register_unavailable', source: US_SOURCE, answer: `NOT VERIFIED: ${id} reads as a US federal award number, but ${many ? 'the public register holds more than one award under it, so the parent contract number is needed' : 'the public award register did not answer just now, so it was not checked'}.` }; }
    if (!a) return { ...base, po_number: id, verified: false, status: 'not_found', source: US_SOURCE, answer: `NOT VERIFIED: no contract award numbered ${id} is in the public US federal award register (USAspending.gov).` };
    const checks = [{ check: 'award exists', ok: true, found: a.id }];
    if (askedVendor) { const x = norm(askedVendor).split(' '), y = new Set(norm(a.supplier).split(' ')); checks.push({ check: 'supplier matches', ok: x.every((w) => y.has(w)), asked: askedVendor, found: a.supplier }); }
    const stated = readOrder(question).money.map((m) => m.value);
    const asked = stated.length ? stated : amount != null && amount !== '' && Number.isFinite(Number(amount)) ? [Number(amount)] : [];
    for (const v of [...new Set(asked)]) checks.push({ check: 'amount matches', ok: Math.abs(v - a.amount) <= 1, asked: v, found: a.amount });
    const bad = checks.filter((k) => !k.ok), ok = !bad.length;
    const facts = `${a.supplier}, ${cash(a.amount)}, ${[a.agency, a.office].filter((x, i, l) => x && l.indexOf(x) === i).join(' / ')}, ${a.start || 'start not given'} to ${a.end || 'end not given'}${a.desc ? `, for ${String(a.desc).toLowerCase().slice(0, 120)}` : ''}`;
    return { ...base, po_number: id, verified: ok, status: ok ? 'published' : bad[0].check === 'supplier matches' ? 'supplier_mismatch' : 'amount_mismatch', amount: a.amount, vendor: a.supplier, currency: 'USD', checks, source: US_SOURCE, source_url: a.url,
      answer: ok ? `VERIFIED: award ${id} is in the US federal award register: ${facts}.`
        : `NOT VERIFIED: award ${id} exists, but ${bad.map((k) => (k.check === 'supplier matches' ? `the supplier on record is ${k.found}, not ${k.asked}` : `the amount on record is ${cash(k.found)}, not ${cash(k.asked)}`)).join(' and ')}. On record: ${facts}.` };
  }
  const s = checkStated(question);
  const what = po ? `order ${po}` : 'this order';
  if (s) return { ...base, verified: s.ok, status: s.status, amount: s.amount ?? null, currency: s.currency, checks: s.checks.map(({ check, ok, say }) => ({ check, ok, found: say })), basis: 'the figures stated in the question', answer: `${s.ok ? 'VERIFIED on the stated figures' : 'NOT VERIFIED'}: for ${what}, ${s.say.join('; ')}.` };
  return { ...base, status: 'details_missing', answer: `NOT VERIFIED: the question gives no order amount, invoice, receipt or approval details for ${what}${askedVendor ? ` (${askedVendor})` : ''}, and its number is not one a public register holds, so it cannot be confirmed or released on what is given.` };
}
