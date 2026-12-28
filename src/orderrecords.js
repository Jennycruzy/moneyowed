// Order records a question brings with it: rows of a published purchase order list, a short ERP record, an instalment
// plan, or a sign-off rule. Everything is read from the question and compared here; anything unclear returns null.
const n = (s) => Number(String(s).replace(/,/g, ''));
const n2 = (x) => Math.round(x * 100) / 100;
const cash = (x, cur) => `${cur} ${x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })}`;
const tidy = (s) => String(s || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12000);
const same = (a, b) => String(a).toUpperCase().replace(/\s+/g, ' ').trim() === String(b).toUpperCase().replace(/\s+/g, ' ').trim();

// ---- a published list: "03/07/2019: s1024865 — ACME LTD", "PO s1025100; ACME LTD; 28/08/2019", "x1019682 | ACME LTD | 24/02/2020"
const ID = '[A-Za-z]{0,4}-?\\d{4,10}', DAY = '\\d{1,2}/\\d{1,2}/\\d{4}|\\d{4}-\\d{2}-\\d{2}', WORD = "(?!\\d{1,4}[/-]\\d)[A-Z0-9&.,'()/-]+(?![a-z])", NAME = `${WORD}(?: ${WORD})*`;
// capital words can run on into the next sentence ("QUALIA CARE LTD I am checking"): a name stops at its legal ending
const nameOf = (s) => { const m = /^.*?\b(?:LTD|LIMITED|LLP|PLC|INC|LLC|CORP|GMBH)\b\.?/.exec(s); return (m ? m[0] : s.replace(/ (?:I|A)$/, '')).trim(); };
export function listRows(t) {
  const rows = [];
  for (const m of t.matchAll(new RegExp(`\\b(${ID})\\s*[;|]\\s*([^;|]{2,90}?)\\s*[;|]\\s*(${DAY})`, 'g'))) rows.push({ id: m[1], name: m[2].trim(), date: m[3], span: [m.index, m.index + m[0].length] });
  if (!rows.length) for (const m of t.matchAll(new RegExp(`(${DAY})\\s*[:;|]\\s*(${ID})\\s*[—–|;-]\\s*(${NAME})`, 'g'))) { const name = nameOf(m[3]); rows.push({ id: m[2], name, date: m[1], span: [m.index, m.index + m[0].length - m[3].length + name.length] }); }
  return rows.length >= 2 ? rows : null;
}
function fromList(t, asked) {
  const rows = listRows(t); if (!rows) return null;
  let rest = t; for (const r of [...rows].reverse()) rest = rest.slice(0, r.span[0]) + ' | ' + rest.slice(r.span[1]);
  // the pair asked about is the one named outside the list; the request's own fields only fill what the words leave out
  const id = (new RegExp(`\\b(${rows.map((r) => r.id).join('|')})\\b`, 'i').exec(rest) || [])[1] || (rest.match(/\b[A-Za-z]{1,3}\d{5,10}\b/) || [])[0] || asked.po;
  const names = [...new Set(rows.map((r) => r.name))].filter((x) => rest.toUpperCase().includes(x.toUpperCase())).sort((a, b) => b.length - a.length);
  const other = (rest.match(/\b[A-Z][A-Z&.'()-]+(?: [A-Z&.'()-]+)*? (?:LTD|LIMITED|LLP|PLC|INC|LLC)\b/) || [])[0];
  const vendor = names[0] || other || asked.vendor;
  if (!id || !vendor) return null;
  const mine = rows.filter((r) => same(r.id, id)), hit = mine.find((r) => same(r.name, vendor)), ok = Boolean(hit);
  // the number is in the question but not in a row that could be read: the list was not understood, so nothing is decided
  if (!mine.length && t.toUpperCase().split(String(id).toUpperCase()).length > rest.toUpperCase().split(String(id).toUpperCase()).length) return null;
  const why = ok ? `it pairs order ${hit.id} with ${hit.name}, dated ${hit.date}`
    : mine.length ? `the list quoted in the question gives ${mine.map((r) => r.name).join(' and ')} for order ${id}, not ${vendor}` : `order ${id} is not in the list quoted in the question`;
  const json = /\bJSON\b/.test(t) ? `${JSON.stringify({ po_number: id, checked_vendor: vendor, verified: ok })} ` : '';
  return { verified: ok, status: ok ? 'matches_record' : mine.length ? 'supplier_mismatch' : 'not_found', po_number: id, vendor, checked_vendor: vendor, amount: null, check: 'supplier on the list', say: why,
    answer: `${json}${ok ? 'VERIFIED on the list quoted in the question' : 'NOT VERIFIED'}: ${why}. The list shows which supplier an order was placed with, not approval or payment.` };
}

// ---- "ERP record PO-2912: lines 53,486, 30,621 and 29,668; approver limit 108,963; budget line 314,170, already committed 209,836"
function fromErpLines(t, asked, o) {
  const m = /\blines?\s*:?\s*((?:\d[\d,]*(?:\.\d+)?)(?:(?:,\s+(?:and\s+)?|\s+and\s+|\s*\+\s*)\d[\d,]*(?:\.\d+)?)+)/i.exec(t); if (!m) return null;
  const lines = m[1].split(/,\s+(?:and\s+)?|\s+and\s+|\s*\+\s*/).map(n), total = n2(lines.reduce((a, x) => a + x, 0)), cur = o.currency || 'USD', tail = t.slice(m.index);
  const get = (re) => { const x = re.exec(tail); return x ? n(x[1]) : null; }, num = '(?:[A-Z]{3}\\s*|[$€£]\\s*)?(\\d[\\d,]*(?:\\.\\d+)?)';
  const limit = get(new RegExp(`\\b(?:approver|approval|authority)(?:'s)?\\s+limit\\s*(?:of|is|:)?\\s*${num}`, 'i')), budget = get(new RegExp(`\\bbudget(?:\\s+line)?\\s*(?:of|is|:)?\\s*${num}`, 'i')), used = get(new RegExp(`\\b(?:already\\s+)?committed\\s*(?:of|is|:)?\\s*${num}`, 'i'));
  const claim = o.money.find((x) => x.at < m.index)?.value ?? null, checks = [], add = (check, ok, status, say) => checks.push({ check, ok, status, say });
  if (claim != null) add('amount on record', Math.abs(claim - total) <= 0.005, 'amount_mismatch', Math.abs(claim - total) <= 0.005 ? `the lines add up to ${cash(total, cur)}, the amount claimed` : `the lines add up to ${cash(total, cur)}, not the ${cash(claim, cur)} claimed`);
  if (limit != null) add('approval limit', total <= limit, 'approval_missing', total <= limit ? `the total is within the approver's limit of ${cash(limit, cur)}` : `the total of ${cash(total, cur)} is ${cash(n2(total - limit), cur)} over the approver's limit of ${cash(limit, cur)}`);
  if (budget != null) { const left = n2(budget - (used || 0)); add('within budget', total <= left, 'over_budget', total <= left ? `it fits the ${cash(left, cur)} left in the budget` : `it is ${cash(n2(total - left), cur)} more than the ${cash(left, cur)} left in the budget`); }
  if (!checks.length) return null;
  const bad = checks.filter((c) => !c.ok);
  return { verified: !bad.length, status: bad.length ? bad[0].status : 'matches_record', amount: total, currency: cur, checks, say: (bad.length ? [...checks.filter((c) => c.ok && c.check === 'amount on record'), ...bad] : checks).map((c) => c.say).join('; ') };
}

// ---- "6 months at GBP 1,500/month (Jan–Jun). Invoice for March: GBP 1,500. February and January already paid."
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MRE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const mon = (s) => MON.findIndex((x) => x.startsWith(s.toLowerCase().slice(0, 3))), cap = (i) => MON[i][0].toUpperCase() + MON[i].slice(1);
function fromInstalments(t, asked, o) {
  const cur = o.currency || 'USD', amt = '(?:[A-Z]{3}\\s*|[A-Z]{0,2}[$€£]\\s*)(\\d[\\d,]*(?:\\.\\d+)?)';
  const rate = new RegExp(`${amt}\\s*(?:/|per |a |each )\\s*month\\b`, 'i').exec(t), inv = new RegExp(`\\binvoice\\s+(?:for|covering)\\s+${MRE}\\b[^.;\\d]{0,20}?${amt}`, 'i').exec(t);
  const span = new RegExp(`\\b${MRE}\\s*(?:–|—|-|to|through)\\s*${MRE}\\b`, 'i').exec(t);
  if (!rate || !inv || !span) return null;
  const from = mon(span[1]), to = mon(span[2]), at = mon(inv[1]), billed = n(inv[2]), each = n(rate[1]);
  const inside = from <= to ? at >= from && at <= to : at >= from || at <= to;
  // only a sentence that says months were paid counts, and "not paid" is not read as paid
  const paid = new Set(t.split(/[.;](?=\s|$)/).filter((s) => /\b(paid|settled)\b/i.test(s) && !/\b(not|un|never)\s*(?:yet\s*)?(?:been\s*)?(paid|settled)\b/i.test(s) && !/\binvoice\s+for\b/i.test(s)).flatMap((s) => [...s.matchAll(new RegExp(`\\b${MRE}\\b`, 'gi'))].map((m) => mon(m[1]))));
  const checks = [{ check: 'month covered', ok: inside, status: 'outside_order_period', say: inside ? `${cap(at)} is inside the ordered period (${cap(from)} to ${cap(to)})` : `${cap(at)} is outside the ordered period (${cap(from)} to ${cap(to)})` },
    { check: 'monthly amount', ok: Math.abs(billed - each) <= 0.005, status: 'amount_mismatch', say: Math.abs(billed - each) <= 0.005 ? `the invoice of ${cash(billed, cur)} is the monthly amount ordered` : `the invoice of ${cash(billed, cur)} is not the ${cash(each, cur)} a month ordered` },
    { check: 'not already paid', ok: !paid.has(at), status: 'already_paid', say: paid.has(at) ? `${cap(at)} is already recorded as paid` : `${cap(at)} is not among the months already paid${paid.size ? ` (${[...paid].sort((a, b) => a - b).map(cap).join(', ')})` : ''}` }];
  const bad = checks.filter((c) => !c.ok);
  return { verified: !bad.length, status: bad.length ? bad[0].status : 'matches_stated_figures', amount: billed, currency: cur, checks, say: (bad.length ? bad : checks).map((c) => c.say).join('; ') };
}

// ---- "Only procurement re-signed, and both procurement and the site lead are required"
function fromSignoffs(t, asked, o) {
  const only = /\bonly\s+(?:the\s+)?([a-z][a-z ]{1,40}?)\s+(?:has\s+|have\s+)?(?:re-?signed|signed(?: off)?|re-?approved|approved)\b/i.exec(t), both = /\bboth\s+(?:the\s+)?([a-z][a-z ]{1,40}?)\s+and\s+(?:the\s+)?([a-z][a-z ]{1,40}?)\s+(?:are\s+(?:required|needed)|must\s+(?:re-?)?(?:sign|approve)|(?:sign-?off|signatures?|approvals?)\s+(?:is|are)\s+(?:required|needed))\b/i.exec(t);
  if (!only || !both) return null;
  const has = only[1].toLowerCase(), need = [both[1], both[2]].map((x) => x.toLowerCase()), missing = need.filter((x) => x !== has);
  if (missing.length !== 1) return null;
  const total = o.money[0]?.value ?? null, cur = o.currency || 'USD', why = /\b(chang\w*|revision|amendment)\b[^.]{0,60}\b(invalidat\w*|void\w*|cancel\w*|reset\w*)\b/i.test(t) ? 'the change cancelled the earlier sign-off, and ' : '';
  return { verified: false, status: 'approval_missing', amount: total, currency: cur, checks: [{ check: 'sign-off', ok: false, say: `${missing[0]} has not signed` }], say: `${why}only ${has} has signed again while ${need.join(' and ')} are both required, so sign-off by the ${missing[0]} is missing and it cannot be released${total != null ? `. The order total is ${cash(total, cur)}` : ''}`.replace('signed again', why ? 'signed again' : 'signed') };
}

// ---- "ERP record: PO-2233, vendor Initech, 120 units at USD 35 each, approved. What is the PO total?"
function fromTotalAsked(t, asked, o) {
  if (!/\b(?:what is|what's|give|state|calculate|work out)\b[^.?!]{0,30}\btotal\b/i.test(t) || !o.lines.length || o.lines.some((l) => l.side !== 'po') || /\binvoice/i.test(t)) return null;
  const total = n2(o.lines.reduce((a, l) => a + l.total, 0)), cur = o.currency || 'USD', approved = /(?:^|[,;:]\s*)approved\b(?!\s*\?)/i.test(t) && !/\b(?:not|un)\s*(?:yet\s*)?approved\b/i.test(t);
  const vendorOk = !asked.vendor || t.toUpperCase().includes(String(asked.vendor).toUpperCase());
  return { verified: approved && vendorOk ? true : null, status: approved && vendorOk ? 'matches_record' : 'calculated', amount: total, currency: cur, checks: [{ check: 'total from the lines', ok: true, say: cash(total, cur) }],
    say: `the order total is ${cash(total, cur)} (${o.lines.map((l) => `${l.qty} at ${cash(l.price, cur)}`).join(' plus ')})${approved ? ', and the record quoted shows the order approved' : ''}` };
}

export function quotedOrder(question, asked, o) {
  const t = tidy(question), list = fromList(t, asked); if (list) return list;
  const r = fromInstalments(t, asked, o) || fromErpLines(t, asked, o) || fromSignoffs(t, asked, o); if (!r) return null;
  return worded(r, asked);
}
// only when no figure could be compared: the total asked for is still worked out
export const askedTotal = (question, asked, o) => { const r = fromTotalAsked(tidy(question), asked, o); return r && worded(r, asked); };
function worded(r, asked) {
  const what = asked.po ? `order ${asked.po}` : 'this order';
  return { ...r, answer: `${r.verified ? 'VERIFIED on the details quoted in the question' : r.verified === null ? 'CALCULATED, NOT VERIFIED' : 'NOT VERIFIED'}: for ${what}, ${r.say}.` };
}
