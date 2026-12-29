// A purchase order quoted as a labelled extract, in whatever layout the system wrote it: YAML-style fields, "::" rows,
// JSON or XML. The lines are multiplied and added up here, then held to the stated totals, the sign-off limit and the
// budget still free. Returns null unless at least one full line (quantity, price, amount) and an order total can be read.
const n = (s) => Number(String(s).replace(/,/g, ''));
const n2 = (x) => Math.round(x * 100) / 100;
const near = (a, b) => Math.abs(a - b) <= 0.011;
const CUR = '(?:(?:USD|AUD|EUR|GBP|CAD|BRL|NZD|SGD|CHF|INR|JPY|SEK|NOK|DKK|PLN|ZAR|US\\$|[$€£₹¥])\\s*)?', NUM = '(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d%-])';
const SEP = '["\']?\\s*(?:[:=]+\\s*)?["\']?\\s*';
const plain = (s) => String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const words = (s) => plain(String(s || '').replace(/[()]/g, ' '));
const LEGAL = /\b(inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|plc|gmbh|sarl|ag|bv|sa|pty|company|co)\b/i;

const LINE = new RegExp(`\\b(?:qty|quantity|units?)${SEP}${NUM}[^\\w]{1,8}(?:unit[_ ]?price|unit[_ ]?cost|price|rate)(?:_[a-z]{3})?${SEP}${CUR}${NUM}[^\\w]{1,8}(?:stated[_ ]?ext(?:ended)?|ext(?:ended)?(?:[_ ](?:price|amount|total))?|line[_ ]?total|amount|total)(?:_[a-z]{3})?${SEP}${CUR}${NUM}`, 'gi');
const NAMES = {
  sub: '(?:stated_)?sub[_ -]?tot(?:al)?|(?:stated_)?sub',
  total: '(?:stated_)?(?:po_|order_|grand_)?tot(?:al)?(?:_(?:amount|value))?',
  limit: '(?:tier_|approval_|approver_|signing_|signoff_|authority_)?limit',
  cap: '(?:budget_)?(?:cap|alloc(?:ated|ation)?)|budget(?:_(?:total|amount))?',
  prior: '(?:prior_|already_|previously_|existing_)(?:encumbrances?|encumbered|commit(?:ted|ments?)|spen[dt])|encumbered|committed',
};
const CHARGE = 'freight|ship(?:ping)?|hndl|handling|tax|vat|gst|duty|customs|insurance|fees?|surcharge|levy';

export function orderExtract(question, { po = null, amount = null, currency = 'USD' } = {}) {
  const t = String(question || '').replace(/[`*]/g, '').replace(/<\/[\w-]+>/g, ' ').replace(/<([\w-]+)>/g, ' $1: ').replace(/\s+/g, ' ').trim().slice(0, 12000);
  const cash = (x) => `${currency} ${x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })}`;
  const lines = [...t.matchAll(LINE)].map((m) => ({ at: m.index, end: m.index + m[0].length, qty: n(m[1]), price: n(m[2]), stated: n(m[3]) }));
  if (!lines.length) return null;
  let prev = 0;
  for (const l of lines) { const head = t.slice(prev, l.at); l.sku = (/\b(?:sku|item|part|code)["']?\s*[:=]+\s*["']?([\w./-]+)/i.exec(head) || /\b(?:ITEM|LINE)[_ ]?\d+\s*::\s*([\w./-]+)/i.exec(head) || [])[1] || null; prev = l.end; }
  // the lines are blanked, so a "total" inside a line is never read as the order's
  let rest = t; for (const l of [...lines].reverse()) rest = rest.slice(0, l.at) + ' '.repeat(l.end - l.at) + rest.slice(l.end);
  // the extract starts at its first field; what comes before is the request
  const start = Math.min(...[/\s::\s/, /\b[a-z]+(?:_[a-z]+)+["']?\s*[:=]/i, /[{[]\s*"/].map((re) => { const i = rest.search(re); return i < 0 ? Infinity : i; }), lines[0].at);
  const head = t.slice(0, start), body = rest.slice(start), all = t.slice(start);
  const field = (names) => { const m = new RegExp(`(?<![\\w-])(?:${names})(?:_[a-z]{3})?${SEP}${CUR}${NUM}`, 'i').exec(body); return m ? { v: n(m[1]), at: m.index } : null; };
  const f = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, field(v)]));
  if (!f.total) return null;
  const total = f.total.v, checks = [], add = (check, ok, status, say) => checks.push({ check, ok, status, say });

  // the header: number, supplier, cost centre and amount asked about against the ones recorded
  if (po && !words(all).includes(words(po))) add('order on record', false, 'record_mismatch', `the record quoted does not carry order ${po}`);
  const vm = /\b(?:vendor|supplier)(?:_name)?["']?\s*[:=]+\s*(?:"([^"]+)"|'([^']+)'|([^,:;{}]+?)(?=\s+[a-z]+(?:_[a-z]+)*\s*[:=]|[,;}]|$))/i.exec(all) || (po && new RegExp(`${String(po).replace(/[^\w-]/g, '\\$&')}\\s*::\\s*([^:]{3,80}?)\\s*::`).exec(all));
  const vendor = vm ? (vm[1] || vm[2] || vm[3] || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || (vm[1] || '').trim() : null;
  if (vendor && plain(vendor).length > 2) { if (words(head).includes(plain(vendor))) add('supplier on record', true, 'record_mismatch', `supplier ${vendor} as asked`); else if (LEGAL.test(head)) add('supplier on record', false, 'record_mismatch', `the supplier on the record is ${vendor}, which is not the one asked about`); }
  const cc = /\bCC-[A-Z0-9-]+/.exec(head), ccs = all.match(/\bCC-[A-Z0-9-]+/g);
  if (cc && ccs) add('cost centre on record', ccs.includes(cc[0]), 'record_mismatch', ccs.includes(cc[0]) ? `cost centre ${cc[0]} as asked` : `the cost centre on the record is ${ccs[0]}, not ${cc[0]}`);
  if (amount != null) add('amount asked', near(amount, total), 'amount_mismatch', near(amount, total) ? `the total of ${cash(total)} is the amount asked about` : `the total on the record is ${cash(total)}, not the ${cash(amount)} asked about`);

  // the arithmetic
  let wrong = false; const sums = (check, say) => { wrong = true; add(check, false, 'arithmetic_error', say); };
  lines.forEach((l, i) => { const x = n2(l.qty * l.price); if (!near(x, l.stated)) sums('line arithmetic', `line ${i + 1}${l.sku ? ` (${l.sku})` : ''} says ${cash(l.stated)} but ${l.qty} at ${cash(l.price)} is ${cash(x)}`); });
  const listed = n2(lines.reduce((a, l) => a + l.stated, 0)), real = n2(lines.reduce((a, l) => a + n2(l.qty * l.price), 0)), sub = f.sub?.v ?? null;
  if (sub != null && !near(listed, sub)) sums('subtotal', `the lines add up to ${cash(listed)}, not the stated subtotal of ${cash(sub)}`);
  // every amount written between the subtotal and the total is a charge, whatever its label; known charges count anywhere
  const seen = new Map(), collect = (re, from, to) => { for (const m of body.slice(from, to).matchAll(re)) seen.set(from + m.index, { name: m[1], v: n(m[2]) }); };
  collect(new RegExp(`(?<![\\w-])(${CHARGE}|discount)(?:_[a-z]{3})?${SEP}${CUR}${NUM}`, 'gi'), 0, body.length);
  const between = f.sub && f.sub.at < f.total.at && !lines.some((l) => l.at - start > f.sub.at && l.at - start < f.total.at) ? body.slice(f.sub.at, f.total.at) : '';
  const unknown = [...between.matchAll(new RegExp(`(?<![\\w-])([A-Za-z][A-Za-z_]*)${SEP}${CUR}${NUM}`, 'g'))].filter((m) => m.index > 0 && ![...seen.keys()].includes(f.sub.at + m.index));
  const extras = n2([...seen.values()].reduce((a, x) => a + (/discount/i.test(x.name) ? -x.v : x.v), 0)), base = sub ?? listed, right = n2(real + extras);
  if (!unknown.length && !near(n2(base + extras), total)) sums('total', `the ${sub != null ? 'subtotal' : 'lines'}${extras ? ' and charges' : ''} come to ${cash(n2(base + extras))}, not the stated total of ${cash(total)}`);
  if (!wrong) add('arithmetic', true, 'arithmetic_error', `the ${lines.length} line${lines.length > 1 ? 's' : ''}${extras ? ' and charges' : ''} add up to the stated total`);

  // sign-off and budget
  const ap = /\b(?:approval|governance|authori[sz]ation|sign[_ -]?off)\w*["']?\s*(?:::|[:=])\s*[{]?\s*(?:["']?\w*status["']?\s*[:=]+\s*)?["']?([A-Za-z][A-Za-z _-]*?)["']?(?=\s*(?:::|[,;}|]|$)|\s+[a-z_]+["']?\s*[:=])/i.exec(all);
  const state = ap ? ap[1].trim().toLowerCase().replace(/_/g, ' ') : null, signed = state != null && /^(?:fully )?approved$/.test(state);
  if (state != null) add('approval', signed, 'not_approved', signed ? 'approval is recorded' : `approval is recorded as ${state}`);
  const spend = Math.max(total, wrong && !unknown.length ? right : total);
  if (f.limit) add('approval limit', spend <= f.limit.v, 'approval_missing', spend <= f.limit.v ? `within the ${cash(f.limit.v)} sign-off limit` : `${cash(n2(spend - f.limit.v))} over the ${cash(f.limit.v)} sign-off limit`);
  let left = '';
  if (f.cap) { const free = n2(f.cap.v - (f.prior?.v || 0)), ok = spend <= free; add('budget', ok, 'over_budget', ok ? `it fits the ${cash(free)} still free in the budget` : `it needs ${cash(n2(spend - free))} more than the ${cash(free)} still free in the budget (${cash(f.cap.v)}${f.prior ? ` less ${cash(f.prior.v)} already committed` : ''})`); if (ok) left = ` Budget left after the order: ${cash(n2(free - spend))}.`; }
  const bad = checks.filter((c) => !c.ok), good = checks.filter((c) => c.ok), open = !bad.length && state == null;
  const say = bad.length ? `${bad.map((c) => c.say).join('; ')}.${good.length ? ` Passed: ${good.map((c) => c.say).join('; ')}.` : ''}` : `${good.map((c) => c.say).join('; ')}${open ? ', but the record shows no approval, so that is not confirmed' : ''}.`;
  return { ok: bad.length ? false : open ? null : true, status: bad.length ? bad[0].status : open ? 'approval_not_stated' : 'matches_record', amount: total, vendor, checks,
    say: `${say}${wrong && !unknown.length && !near(right, total) ? ` Recomputed from the lines, the total is ${cash(right)} against ${cash(total)} stated.` : ''}${left}` };
}
