// Sums that a line-by-line match misses: goods that arrived in several deliveries, an invoice paid in several payments,
// and one document carried at two different amounts in two records.
import { num, show, SIGN } from './invoicematch.js';
import { datesIn, addDays, daysBetween, sayDate } from './general.js';

const N = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,4})?', C = '(US\\$|C\\$|A\\$|\\$|€|£|¥|₹|\\b(?:USD|EUR|GBP|CAD|AUD|CHF|INR|JPY|SGD|NZD|SEK|NOK|DKK|PLN|ZAR|NGN|AED)\\b)';
const U = '(kg|kgs|kilograms?|grams?|tonnes?|tons?|units?|pcs|pieces?|items?|boxes|box|cases?|cartons?|pallets?|litres?|liters?|metres?|meters?|rolls?|bags?|sets?|drums?|barrels?|packs?|reams?|sheets?|bottles?|laptops?|licen[cs]es?|seats?)';
const r2 = (x) => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100, code = (c) => (c ? SIGN[c] || c.toUpperCase() : null), q4 = (x) => (+x.toFixed(4)).toLocaleString('en-US');
const NOTE = ' Worked out from the figures in the question; the documents themselves were not seen.';

// "Delivery 1: 200 kg received. Delivery 2: 280 kg received. Invoice: 500 kg at GBP 3.10"
function severalDeliveries(t) {
  const got = [...t.matchAll(new RegExp(`(${N})\\s*${U}\\s+(?:were\\s+|was\\s+|got\\s+|have\\s+been\\s+)?(?:received|delivered|arrived|accepted|booked\\s+in|came\\s+in|turned\\s+up)\\b`, 'gi'))];
  if (got.length < 2) { const m = new RegExp(`\\b(?:received|deliver(?:ed|ies)\\s+of|arrived\\s+in\\s+\\w+\\s+(?:lots|deliveries|shipments)\\s+of)\\s+(${N})\\s*${U}?\\s*(?:[^.;\\d]{0,30}?)(?:,|\\band\\b|\\bthen\\b|\\bplus\\b)\\s*(?:another\\s+|a\\s+further\\s+)?(${N})\\s*${U}`, 'i').exec(t); if (!m) return null; got.length = 0; got.push([m[0], m[1], m[2] || m[4]], [m[0], m[3], m[4]]); }
  const inv = new RegExp(`\\b(?:invoice[ds]?|billed|bills?|charged)\\b[^.;]{0,40}?(${N})\\s*${U}?\\s*(?:at|@|x|×|for)\\s*${C}\\s?(${N})`, 'i').exec(t) || new RegExp(`\\b(?:invoice[ds]?|billed|bills?)\\b[^.;]{0,30}?(${N})\\s*${U}`, 'i').exec(t); if (!inv) return null;
  const po = new RegExp(`\\b(?:PO|purchase\\s+order|order(?:ed)?)\\b[^.;]{0,30}?(${N})\\s*${U}?\\s*(?:at|@|x|×|for)\\s*${C}\\s?(${N})`, 'i').exec(t) || new RegExp(`\\b(?:PO|purchase\\s+order|order(?:ed)?)\\b[^.;]{0,30}?(${N})\\s*${U}`, 'i').exec(t);
  const unit = (got[0][2] || inv[2] || 'units').toLowerCase(), parts = got.map((m) => num(m[1])), R = r2(parts.reduce((a, x) => a + x, 0)), B = num(inv[1]), P = inv[4] ? num(inv[4]) : po && po[4] ? num(po[4]) : null, c = code(inv[3] || (po && po[3]) || null);
  if (!(B > 0) || parts.some((x) => !(x > 0))) return null;
  const O = po ? num(po[1]) : null, OP = po && po[4] ? num(po[4]) : null, over = r2(B - R), sum = `${parts.map(q4).join(' + ')} = ${q4(R)} ${unit}`, amt = (x) => (P == null ? null : r2(x * P));
  const price = OP != null && P != null && Math.abs(OP - P) > 0.0001 ? ` The unit price also differs: the order says ${show(OP, c)} and the invoice ${show(P, c)}, ${show(r2(Math.abs(P - OP) * Math.min(B, R)), c)} on the goods received.` : OP != null && P != null ? ' The unit price agrees with the order.' : '';
  const still = O != null && O > R ? ` The order was for ${q4(O)} ${unit}, so ${q4(O - R)} ${unit} are still to come.` : '';
  if (over > 0.0001) {
    const hold = amt(over), pay = amt(R);
    return { status: 'mismatch', reconciled: false, discrepancy: hold, currency: c, mismatches: [`${q4(B)} ${unit} invoiced, ${q4(R)} received over ${parts.length} deliveries, ${q4(over)} billed without goods${hold == null ? '' : ` (${show(hold, c)})`}`],
      answer: `NO, DO NOT PAY IT IN FULL: ${pay == null ? `${q4(over)} ${unit} are billed without goods` : `pay ${show(pay, c)} and hold ${show(hold, c)}`}. The deliveries add up to ${sum}, and the invoice bills ${q4(B)} ${unit}, so ${q4(over)} ${unit} are billed without goods${hold == null ? '' : `: ${q4(over)} × ${show(P, c)} = ${show(hold, c)}`}.${pay == null ? '' : ` Supported by the receipts: ${q4(R)} × ${show(P, c)} = ${show(pay, c)} of the ${show(amt(B), c)} invoiced.`}${still}${price} Pay the rest when the missing goods are received, or ask the supplier for a credit note.${NOTE}` };
  }
  if (over < -0.0001) return { status: 'mismatch', reconciled: false, discrepancy: amt(-over), currency: c, mismatches: [`${q4(R)} ${unit} received, ${q4(B)} invoiced: ${q4(-over)} received and not yet billed`], answer: `PAY THE INVOICE, AND EXPECT ANOTHER: the deliveries add up to ${sum} and the invoice bills only ${q4(B)} ${unit}${amt(B) == null ? '' : ` (${show(amt(B), c)})`}, so everything billed was received. ${q4(-over)} ${unit} were received and are not on this invoice${amt(-over) == null ? '' : `: accrue ${show(amt(-over), c)} for them`}.${price}${NOTE}` };
  return { status: 'reconciled', reconciled: true, discrepancy: 0, currency: c, mismatches: [], answer: `YES, PAY IT IN FULL: the deliveries add up to ${sum}, which is the quantity invoiced${amt(B) == null ? '' : `, and ${q4(B)} × ${show(P, c)} = ${show(amt(B), c)}`}.${price}${NOTE}` };
}

// "Invoice total is USD 5,000. Payments received: USD 2,000 on 1 December and USD 2,500 on 15 December. What is still outstanding?"
function severalPayments(t) {
  const asked = /\b(?:outstanding|balance|remain\w*|still\s+(?:owed|owing|due|open|unpaid|to\s+pay)|left\s+to\s+pay|short(?:fall|\s+paid)?|fully\s+paid|paid\s+in\s+full|settled|overpaid|under-?paid)\b/i.test(t), loose = !asked && /\b(?:reconcil\w*|ties?\s+out|tied\s+out|cleared|fully\s+covered|square[ds]?)\b/i.test(t); if (!asked && !loose) return null;
  const at = /\b(?:payments?|paid|remittances?|instal+ments?|transfers?|receipts?\s+of\s+payment|we\s+(?:have\s+)?(?:received|sent))\b/i.exec(t); if (!at) return null;
  // asked only "does it reconcile": the figures must be payments and credit notes, with no order or receipt among them
  if (loose && /\b(?:purchase\s+orders?|P\.?O\.?\b|ordered|goods\s+rece\w+|GRN|units?|pcs|each|@|statement)\b/i.test(t)) return null;
  const total = new RegExp(`\\b(?:invoice[ds]?|INV[-/#]?\\s?\\d[\\w/-]*|bill|amount\\s+due|total\\s+due)(?![\\w-])[^.;]{0,50}?${C}\\s?(${N})`, 'i').exec(t.slice(0, at.index)) || new RegExp(`\\b(?:invoice[ds]?|INV[-/#]?\\s?\\d[\\w/-]*|bill|amount\\s+due|total\\s+due)(?![\\w-])[^.;]{0,50}?${C}\\s?(${N})`, 'i').exec(t); if (!total) return null;
  const from = total.index < at.index ? at.index : 0, tail = total.index < at.index ? t.slice(at.index) : t.slice(0, total.index);
  const cr = [...tail.matchAll(new RegExp(`\\bcredit\\s+(?:note|memo)s?\\b[^.;\\d$€£]{0,30}?${C}\\s?(${N})|${C}\\s?(${N})\\s+credit\\s+(?:note|memo)`, 'gi'))], crAt = new Set(cr.map((m) => m.index + m[0].search(new RegExp(`${C}\\s?(?:${N})`, 'i')))), credits = cr.map((m) => num(m[2] || m[4]));
  const pays = [...tail.matchAll(new RegExp(`${C}\\s?(${N})`, 'gi'))].filter((m) => !crAt.has(m.index)).map((m) => num(m[2])); if ((pays.length < 2 && !(pays.length === 1 && credits.length)) || from < 0) return null;
  const c = code(total[1]), T0 = num(total[2]), CR = r2(credits.reduce((a, x) => a + x, 0)), T = r2(T0 - CR), S = r2(pays.reduce((a, x) => a + x, 0)), left = r2(T - S), sum = pays.length > 1 ? `${pays.map((x) => show(x, c)).join(' + ')} = ${show(S, c)}` : show(S, c);
  if (credits.length) { const owed = `A supplier's credit note lowers what is owed: ${show(T0, c)} − ${show(CR, c)} = ${show(T, c)}.`, paid = `Paid: ${sum}.`, base = { currency: c };
    if (left > 0.005) return { ...base, status: 'mismatch', reconciled: false, discrepancy: left, mismatches: [`invoice ${show(T0, c)} less credit note ${show(CR, c)} = ${show(T, c)}; paid ${show(S, c)}; ${show(left, c)} outstanding`], answer: `DOES NOT TIE OUT: ${show(left, c)} IS STILL OUTSTANDING. ${owed} ${paid} ${show(T, c)} − ${show(S, c)} = ${show(left, c)} still to pay.${NOTE}` };
    if (left < -0.005) return { ...base, status: 'mismatch', reconciled: false, discrepancy: -left, mismatches: [`invoice ${show(T0, c)} less credit note ${show(CR, c)} = ${show(T, c)}; paid ${show(S, c)}; overpaid by ${show(-left, c)}`], answer: `DOES NOT TIE OUT: OVERPAID BY ${show(-left, c)}. ${owed} ${paid} ${show(S, c)} − ${show(T, c)} = ${show(-left, c)} paid too much, to be refunded or held as a credit on the account. (The payment alone is ${show(Math.abs(r2(S - T0)), c)} ${S >= T0 ? 'over' : 'under'} the invoice${Math.abs(Math.abs(S - T0) - CR) < 0.005 ? '; if the credit note was raised only to record that overpayment, the two cancel, so ask the supplier which it is' : ''}.)${NOTE}` };
    return { ...base, status: 'reconciled', reconciled: true, discrepancy: 0, mismatches: [], answer: `TIES OUT: nothing is outstanding. ${owed} ${paid} The payment${pays.length > 1 ? 's equal' : ' equals'} the reduced amount.${NOTE}` }; }
  if (left > 0.005) return { status: 'mismatch', reconciled: false, discrepancy: left, currency: c, mismatches: [`invoice ${show(T, c)}, ${pays.length} payments ${show(S, c)}, ${show(left, c)} outstanding`], answer: `${show(left, c)} IS STILL OUTSTANDING: the invoice is ${show(T, c)} and the ${pays.length} payments add up to ${sum}, so ${show(T, c)} − ${show(S, c)} = ${show(left, c)}. The invoice is part paid (${+(S / T * 100).toFixed(2)}%), not settled: keep it open for ${show(left, c)}, and check for a deduction, a credit note or bank charges before chasing it.${NOTE}` };
  if (left < -0.005) return { status: 'mismatch', reconciled: false, discrepancy: -left, currency: c, mismatches: [`invoice ${show(T, c)}, ${pays.length} payments ${show(S, c)}, overpaid by ${show(-left, c)}`], answer: `NOTHING IS OUTSTANDING: IT IS OVERPAID BY ${show(-left, c)}. The invoice is ${show(T, c)} and the ${pays.length} payments add up to ${sum}. Hold the extra ${show(-left, c)} as a credit on the account or refund it; check first that one payment was not meant for another invoice.${NOTE}` };
  return { status: 'reconciled', reconciled: true, discrepancy: 0, currency: c, mismatches: [], answer: `NOTHING IS OUTSTANDING: the invoice is ${show(T, c)} and the ${pays.length} payments add up to ${sum}, so it is paid in full.${NOTE}` };
}

// "INV-7781 for $2,310.00 posted on 2 May and posted again on 9 May. The vendor sent only one invoice."
function postedTwice(t) {
  const m = /\b(posted|booked|entered|recorded|paid|keyed|logged)\b[^.?]{0,70}?\b(?:twice|two\s+times|again|a\s+second\s+time|in\s+duplicate)\b|\bduplicate\s+(posting|entry|payment)\b|\b(?:appears?|shows?\s+up|is\s+listed|sits)\s+twice\b/i.exec(t); if (!m) return null;
  if (/\b(?:purchase\s+orders?|P\.?O\.?\b|goods\s+rece\w+|GRN|units?|pcs|each|@)\b/i.test(t)) return null;
  const all = [...t.matchAll(new RegExp(`${C}\\s?(${N})`, 'gi'))], amounts = [...new Set(all.map((x) => num(x[2])))]; if (amounts.length !== 1) return null;
  const c = code(all[0][1]), X = amounts[0], ref = (/\b((?:INV|BILL|SINV)[-/#]?\s?\d[\w/-]*)/i.exec(t) || [])[1] || 'the invoice', paid = /^paid$/i.test(m[1] || '') || /payment/i.test(m[2] || '');
  const days = [...t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/gi)].map((x) => `${x[1]} ${x[2]}`), when = days.length === 2 ? ` (${days[0]} and ${days[1]})` : '';
  return { status: 'mismatch', reconciled: false, discrepancy: X, currency: c, mismatches: [`${ref}: ${show(X, c)} ${paid ? 'paid' : 'posted'} twice, ${show(X, c)} too much`],
    answer: paid ? `PAID TWICE: ${show(X, c)} OVERPAID. ${ref} for ${show(X, c)} was paid two times${when}, and there is one invoice: 2 × ${show(X, c)} = ${show(2 * X, c)} paid against ${show(X, c)} due. Recover ${show(X, c)} from the supplier as a refund or a credit note, and find how the second payment passed the duplicate check.${NOTE}`
      : `DUPLICATE POSTING: THE LEDGER IS OVERSTATED BY ${show(X, c)}. ${ref} for ${show(X, c)} is in the ledger twice${when}, and the supplier sent one invoice: 2 × ${show(X, c)} = ${show(2 * X, c)} booked against ${show(X, c)} owed. Reverse the second posting. If both postings were paid, ${show(X, c)} has to come back as a refund or a credit note.${NOTE}` };
}

// "Invoice dated 14 January 2025 for $12,000 on net 30 terms. It was paid in full on 20 February 2025. Was it paid late?"
function paidLate(t) {
  const term = /\bnet[\s-]?(\d{1,3})\b|\b(\d{1,3})\s+days?\s+(?:net|terms|credit|from\s+(?:the\s+)?(?:invoice|date))|\b(?:due|payable|payment)\s+(?:is\s+)?(?:within|in)\s+(\d{1,3})\s+days/i.exec(t); if (!term || /\b\d{1,2}\s?\/\s?\d{1,2},?\s*n(?:et)?/i.test(t)) return null;
  if (!/\b(?:late|on\s+time|overdue|past\s+due|due\s+date|when\s+(?:is|was)\s+it\s+due|in\s+time|timely)\b/i.test(t)) return null;
  const D = datesIn(t); if (!D.length) return null; const n = +(term[1] || term[2] || term[3]);
  const invD = (D.find((d) => /\b(?:dated|date[d]?\s+of|issued|invoice\s+date|raised)\b[^.;]{0,12}$/i.test(t.slice(Math.max(0, d.at - 30), d.at))) || D[0]).iso;
  const payM = D.find((d) => d.iso !== invD && /\b(?:paid|payment|settled|remitted|cleared|received)\b[^.;]{0,40}$/i.test(t.slice(Math.max(0, d.at - 60), d.at))), payD = payM?.iso || null;
  const due = addDays(invD, n), all = [...t.matchAll(new RegExp(`${C}\\s?(${N})`, 'gi'))], c = all.length ? code(all[0][1]) : null, X = all.length ? num(all[0][2]) : null, P = all.length > 1 ? num(all[1][2]) : null;
  const full = /\bin\s+full\b|\bfull\s+(?:amount|payment)\b|\bfully\b/i.test(t) || (P != null && Math.abs(P - X) < 0.005), rule = `Net ${n} from the invoice date of ${sayDate(invD)} gives a due date of ${sayDate(due)}.`;
  if (!payD) return { status: 'explained', reconciled: null, discrepancy: null, currency: c, mismatches: [], answer: `DUE ${sayDate(due).toUpperCase()}. ${rule} Payment after that date is late.${NOTE}` };
  const late = daysBetween(due, payD), amt = X == null ? '' : full ? ` The amount reconciles: it was paid in full, ${show(X, c)} against ${show(X, c)}, so nothing is outstanding.` : P != null ? ` The amount does not reconcile: ${show(P, c)} paid against ${show(X, c)} invoiced, ${show(Math.abs(X - P), c)} ${P < X ? 'still outstanding' : 'overpaid'}.` : '';
  const short = P != null && !full;
  if (late > 0) return { status: short ? 'mismatch' : 'reconciled', reconciled: !short, discrepancy: short ? r2(Math.abs(X - P)) : 0, currency: c, mismatches: [`paid ${late} day${late === 1 ? '' : 's'} late: due ${due}, paid ${payD}`], days_late: late, due_date: due, answer: `PAID LATE BY ${late} DAY${late === 1 ? '' : 'S'}. ${rule} It was paid on ${sayDate(payD)}, ${late} day${late === 1 ? '' : 's'} after.${amt} Check the contract for late-payment interest or a lost discount.${NOTE}` };
  return { status: short ? 'mismatch' : 'reconciled', reconciled: !short, discrepancy: short ? r2(Math.abs(X - P)) : 0, currency: c, mismatches: [], days_late: 0, due_date: due, answer: `PAID ON TIME. ${rule} It was paid on ${sayDate(payD)}, ${late === 0 ? 'on the due date' : `${-late} day${late === -1 ? '' : 's'} before`}.${amt}${NOTE}` };
}

// "The ledger shows INV-881 posted at 2,340.00. The supplier statement lists INV-881 at 2,430.00."
const SOURCE = '((?:general\\s+|sub-?|purchase\\s+|AP\\s+|accounts\\s+payable\\s+)?ledger|(?:supplier|vendor|customer|bank)\\s+statement|statement|books|ERP|accounting\\s+system|remittance(?:\\s+advice)?|bank|invoice\\s+copy|original\\s+invoice)';
function twoRecords(t) {
  const ref = (/\b((?:INV|BILL|SINV|CN|CR)[-/#]?\s?\d[\w/-]*)/i.exec(t) || [])[1]; if (!ref) return null;
  const clean = t.replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/g, ' ').replace(new RegExp(ref.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), 'gi'), ' REF ');
  const rows = [...clean.matchAll(new RegExp(`\\b(?:the\\s+|our\\s+|their\\s+)?${SOURCE}\\b[^.;?]{0,60}?(?:at|for|of|as|:|=|amount(?:ing)?\\s+to|total(?:ling)?)\\s*${C}?\\s?(${N})(?!\\s*%)`, 'gi'))].map((m) => ({ who: m[1].toLowerCase().replace(/\s+/g, ' '), c: code(m[2]), x: num(m[3]), raw: m[3] }));
  if (rows.length !== 2 || rows[0].who === rows[1].who) return null;
  const [a, b] = rows, c = a.c || b.c, d = r2(Math.abs(a.x - b.x));
  if (d < 0.005) return { status: 'reconciled', reconciled: true, discrepancy: 0, currency: c, mismatches: [], answer: `THEY AGREE: the ${a.who} and the ${b.who} both carry ${ref} at ${show(a.x, c)}. Nothing to correct on this item.${NOTE}` };
  const da = Math.round(a.x * 100).toString(), db = Math.round(b.x * 100).toString(), diffAt = da.length === db.length ? [...da].map((ch, i) => (ch === db[i] ? -1 : i)).filter((i) => i >= 0) : [];
  const swapped = diffAt.length === 2 && diffAt[1] === diffAt[0] + 1 && da[diffAt[0]] === db[diffAt[1]] && da[diffAt[1]] === db[diffAt[0]], lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x), low = a.x < b.x ? a : b, high = a.x < b.x ? b : a;
  const why = swapped ? ` The two amounts are the same digits with two neighbours swapped (${da.slice(diffAt[0], diffAt[1] + 1)} against ${db.slice(diffAt[0], diffAt[1] + 1)}), and the difference divides by 9: the usual sign of a keying slip (a transposition).` : Math.abs(hi / lo - 10) < 0.0001 ? ' One amount is ten times the other, the sign of a misplaced decimal point.' : '';
  return { status: 'mismatch', reconciled: false, discrepancy: d, currency: c, mismatches: [`${ref}: ${a.who} ${show(a.x, c)}, ${b.who} ${show(b.x, c)}, ${show(d, c)} apart`],
    answer: `THEY DO NOT AGREE: ${show(d, c)} APART. The ${a.who} carries ${ref} at ${show(a.x, c)} and the ${b.who} at ${show(b.x, c)}; ${show(hi, c)} − ${show(lo, c)} = ${show(d, c)}.${why} The invoice document itself decides which figure is right: if it says ${show(high.x, c)}, post a further ${show(d, c)} to the ${low.who}; if it says ${show(low.x, c)}, the ${high.who} is overstated by ${show(d, c)} and its owner should correct it. Pay on neither figure until the invoice has been checked.${NOTE}` };
}

// "Receipt: gross weight 540 kg, tare 40 kg, net 500 kg. Invoice bills 540 kg at USD 6.40": goods are bought by net
// weight, so an invoice for the gross weight charges for the packaging
function grossBilled(t) {
  const W = '(kg|kgs|kilograms?|g|grams?|t|tonnes?|tons?|lbs?|pounds?)', g = new RegExp(`\\bgross(?:\\s+\\w+){0,2}?\\s+weight\\b[^\\d.;]{0,20}(${N})\\s*${W}\\b`, 'i').exec(t) || new RegExp(`(${N})\\s*${W}\\s+gross\\b`, 'i').exec(t); if (!g) return null;
  const n = new RegExp(`\\bnet(?:\\s+\\w+){0,2}?\\s+weight\\b[^\\d.;]{0,20}(${N})\\s*${W}\\b`, 'i').exec(t) || new RegExp(`(${N})\\s*${W}\\s+net\\b`, 'i').exec(t), tt = new RegExp(`\\b(?:total\\s+tare|tare\\s+(?:weight\\s+)?(?:total|in\\s+all|altogether))\\b[^\\d.;]{0,20}(${N})\\s*${W}\\b`, 'i').exec(t), per = new RegExp(`\\btare(?:\\s+weight)?\\b[^\\d.;]{0,20}(${N})\\s*${W}\\s*(?:\\/|per|each|a)\\s*(drum|bag|box|pallet|crate|container|barrel|sack|carton|tote|unit)`, 'i').exec(t), cnt = per ? new RegExp(`(\\d[\\d,]*)\\s+${per[3]}s?\\b`, 'i').exec(t) : null;
  const G = num(g[1]), unit = g[2].toLowerCase(), tare = tt ? num(tt[1]) : per && cnt ? num(per[1]) * num(cnt[1]) : null, net = n ? num(n[1]) : tare != null ? G - tare : null; if (net == null || !(net < G)) return null;
  const inv = new RegExp(`\\b(?:invoice[ds]?|bill(?:ed|s)?|charged)\\b[^.;]{0,60}?(${N})\\s*${W}\\s*(?:at|@|x|×)\\s*${C}\\s?(${N})`, 'i').exec(t); if (!inv) return null;
  const B = num(inv[1]), c = code(inv[3]), P = num(inv[4]), po = new RegExp(`\\b(?:PO|purchase\\s+order|order(?:ed)?)\\b[^.;]{0,60}?(${N})\\s*${W}\\b`, 'i').exec(t), O = po ? num(po[1]) : null, tareSay = tare != null ? `${q4(G)} ${unit} gross less ${q4(tare)} ${unit} tare${per && cnt && !tt ? ` (${q4(num(cnt[1]))} × ${q4(num(per[1]))} ${unit})` : ''} = ${q4(net)} ${unit} net` : `${q4(G)} ${unit} gross, ${q4(net)} ${unit} net`;
  // other charges that both documents carry at the same amount are left in what is payable
  const tot = [...t.matchAll(new RegExp(`\\btotal\\b\\s*(?:=|:|is|of)?\\s*${C}\\s?(${N})`, 'gi'))].map((m) => num(m[2])), invTot = tot.length ? Math.max(...tot) : null;
  if (Math.abs(B - G) < 0.0001 && B > net) { const over = B - net, hold = r2(over * P), goods = r2(net * P), pay = invTot != null && invTot >= r2(B * P) ? r2(invTot - hold) : goods;
    return { status: 'mismatch', reconciled: false, discrepancy: hold, currency: c, mismatches: [`invoice bills the gross weight ${q4(B)} ${unit}; net received ${q4(net)} ${unit}${O != null ? `, ordered ${q4(O)} ${unit}` : ''}; ${q4(over)} ${unit} of packaging billed as goods (${show(hold, c)})`],
      answer: `DOES NOT RECONCILE: THE INVOICE BILLS THE GROSS WEIGHT, ${show(hold, c)} TOO MUCH. The receipt shows ${tareSay}${O != null ? (Math.abs(O - net) < 0.0001 ? `, which is the ${q4(O)} ${unit} ordered` : `, against ${q4(O)} ${unit} ordered`) : ''}. The invoice bills ${q4(B)} ${unit}, the weight with the packaging, so ${q4(over)} ${unit} of tare are charged as goods: ${q4(over)} × ${show(P, c)} = ${show(hold, c)}. Goods payable: ${q4(net)} × ${show(P, c)} = ${show(goods, c)}${pay !== goods ? `; with the other charges as invoiced, pay ${show(pay, c)} of the ${show(invTot, c)}` : ''}. Hold ${show(hold, c)} and ask for a credit note or a corrected invoice.${NOTE}` }; }
  if (Math.abs(B - net) < 0.0001) return { status: 'reconciled', reconciled: true, discrepancy: 0, currency: c, mismatches: [], answer: `THE WEIGHT RECONCILES: the invoice bills ${q4(B)} ${unit}, the net weight received (${tareSay})${O != null && Math.abs(O - net) < 0.0001 ? `, which is also the quantity ordered` : ''}: ${q4(B)} × ${show(P, c)} = ${show(r2(B * P), c)}. The packaging is not charged.${NOTE}` };
  return null;
}

export const sumCase = (t) => grossBilled(t) || severalDeliveries(t) || postedTwice(t) || paidLate(t) || severalPayments(t) || twoRecords(t);
