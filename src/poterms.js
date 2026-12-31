// Purchase-order questions that are settled by a rule and the figures in the question itself:
// early-payment terms ("2/10 Net 30"), an invoice in another currency than its order, and why duties are split.
import { orderCurrency } from './invoicecases.js';

const SYM = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR' };
const cash = (n, c) => `${c} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const iso = (d) => d.toISOString().slice(0, 10), plus = (d, n) => new Date(d.getTime() + n * 864e5), dayName = (d) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()];
const MONTHS = 'january february march april may june july august september october november december'.split(' ');
function datesIn(t) {
  const out = [];
  for (const m of t.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) out.push({ i: m.index, d: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) });
  for (const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s+(20\d\d)\b/gi)) out.push({ i: m.index, d: new Date(Date.UTC(+m[3], MONTHS.findIndex((x) => x.startsWith(m[2].toLowerCase().slice(0, 3))), +m[1])) });
  for (const m of t.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/gi)) out.push({ i: m.index, d: new Date(Date.UTC(+m[3], MONTHS.findIndex((x) => x.startsWith(m[1].toLowerCase().slice(0, 3))), +m[2])) });
  return out.filter((x) => !Number.isNaN(x.d.getTime())).sort((a, b) => a.i - b.i);
}

// "2/10 Net 30 on an invoice of $5,000 dated 2026-12-01: what is due if paid on 2026-12-09, and on 2026-12-15?"
export function paymentTerms(text) {
  const t = String(text || '').replace(/[`*]/g, ''), m = /\b(\d+(?:\.\d+)?)\s*%?\s*\/\s*(\d{1,3})\s*,?\s*(?:net|n)\s*\/?\s*(\d{1,3})\b/i.exec(t); if (!m) return null;
  const pct = +m[1], win = +m[2], net = +m[3]; if (!(pct > 0 && pct < 50 && win < net && net <= 365)) return null;
  const a = /(?:(USD|EUR|GBP|CAD|AUD|INR|JPY|CHF)\s*|([$€£¥₹])\s?)(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*(USD|EUR|GBP|CAD|AUD|INR|JPY|CHF)\b/.exec(t.replace(m[0], ' ')), amount = a ? +(a[3] || a[4]).replace(/,/g, '') : null, cur = a ? a[1] || SYM[a[2]] || a[5] : null;
  const ds = datesIn(t), at = (re) => { const k = re.exec(t); if (!k) return null; return ds.find((x) => x.i >= k.index && x.i - k.index < 60) || null; }, inv = at(/\b(?:dated|invoice date|invoiced(?: on)?|issued(?: on)?|invoice of [^.]{0,30}?dated)\b/i) || ds[0] || null;
  const terms = `${m[1]}/${win} Net ${net}`, rule = `${terms} means ${pct}% may be taken off if the invoice is paid within ${win} days of its date; otherwise the full amount is due within ${net} days`;
  if (!inv) return { status: 'terms_explained', verified: null, amount, answer: `${terms.toUpperCase()}: ${pct}% may be taken off if the invoice is paid within ${win} days of its date; otherwise the full amount is due within ${net} days.${amount ? ` On ${cash(amount, cur)} the discount is ${cash(amount * pct / 100, cur)}, so ${cash(amount * (1 - pct / 100), cur)} settles it inside the ${win} days.` : ''} The question gives no invoice date, so the two deadlines cannot be put on the calendar.` };
  const last = plus(inv.d, win), due = plus(inv.d, net), pays = ds.filter((x) => x !== inv && x.d >= inv.d), part = (d) => { const n = Math.round((d - inv.d) / 864e5), ok = n <= win, late = n > net; return { n, ok, late, say: amount ? `paid on ${iso(d)} (day ${n}): ${ok ? `${cash(amount * (1 - pct / 100), cur)}, the ${pct}% discount of ${cash(amount * pct / 100, cur)} applies because day ${n} is within the ${win} days` : `${cash(amount, cur)}, the full amount, because day ${n} is after the discount window closed on ${iso(last)}${late ? `, and it is ${n - net} day${n - net === 1 ? '' : 's'} past the final due date` : ''}`}` : `paid on ${iso(d)} (day ${n}): ${ok ? `the ${pct}% discount applies` : `no discount${late ? ', and it is late' : ''}`}` }; };
  const lines = pays.slice(0, 4).map((x) => part(x.d)), wk = (d) => (d.getUTCDay() === 0 || d.getUTCDay() === 6 ? ` (a ${dayName(d)}; the contract or local practice decides whether that moves to the next working day)` : '');
  const head = amount && lines.length ? lines.map((x, i) => `${cash(amount * (x.ok ? 1 - pct / 100 : 1), cur)} if paid on ${iso(pays[i].d)}`).join('; ') : amount ? `${cash(amount * (1 - pct / 100), cur)} if paid by ${iso(last)}, ${cash(amount, cur)} after that` : `Discount until ${iso(last)}`;
  const answer = `${head}; final due date ${iso(due)}. ${rule}. Invoice date ${iso(inv.d)}: the discount window runs to ${iso(last)} (date + ${win} days)${wk(last)}, and the net due date is ${iso(due)} (date + ${net} days)${wk(due)}.${lines.length ? ` ${lines.map((x) => x.say[0].toUpperCase() + x.say.slice(1)).join('. ')}.` : ''}${amount ? ` Taking the discount is worth an annual rate of about ${(pct / (100 - pct) * 365 / (net - win) * 100).toFixed(1)}%, so it is normally taken when cash allows.` : ''} Days are counted from the invoice date, which is the usual reading; if the contract counts from receipt of goods or of the invoice, the dates move with it. Worked out from the figures in the question.`;
  return { status: 'terms_computed', verified: null, amount, currency: cur, discount_until: iso(last), due_date: iso(due), checks: lines.map((x, i) => ({ paid_on: iso(pays[i].d), day: x.n, discount: x.ok, amount_due: amount ? +(amount * (x.ok ? 1 - pct / 100 : 1)).toFixed(2) : null })), answer };
}

// why the same person may not set up the vendor, approve the order and release the payment
export function dutiesSplit(text) {
  const t = String(text || ''); if (!/\bsegregation of duties\b|\bseparation of duties\b|\bSoD\b|\bfour[- ]eyes\b/i.test(t)) return null;
  const who = /\b(?:same|one|single)\s+(?:employee|person|user|clerk|buyer|individual|account)\b/i.test(t), names = (/\b(?:requester|buyer|approver|creator|user)\s+(?:and|=|is also the)\s+(?:the\s+)?(?:approver|receiver|payer|requester)\b/i.exec(t) || [])[0];
  if (!/\bwhy\b|\bexplain\b|\bpurpose\b|\bforbid\w*\b|\bprohibit\w*\b|\brisk\b|\bviolat\w*\b|\bconflict\b|\ballowed\b|\bcan\b|\bshould\b|\bis it\b/i.test(t) && !who && !names) return null;
  const why = /\bwhy\b|\bexplain\b|\bpurpose\b/i.test(t);
  const answer = `${why ? 'BECAUSE ONE PERSON HOLDING ALL THREE STEPS CAN STEAL WITHOUT ANYONE ELSE TOUCHING THE TRANSACTION.' : 'YES, THAT IS A SEGREGATION OF DUTIES CONFLICT: one person holding these steps can take money without anyone else touching the transaction.'} Whoever can (1) create a vendor master record can invent a supplier or put their own bank account on a real one; (2) approving the purchase order then authorises the spend to that vendor; (3) posting the goods receipt and releasing payment "confirms" a delivery that never happened and sends the money. Each step is meant to be the check on the one before it: the three-way match (order, receipt, invoice) only proves anything when different people stand behind the three documents. With one person behind all of them the match passes by itself, so a fictitious-vendor or ghost-delivery fraud leaves a clean-looking trail, and an honest mistake is not caught either. Segregation of Duties therefore splits four kinds of power: custody of master data (vendor setup and bank details), authorisation (approving the order), recording (goods receipt and invoice posting) and custody of cash (payment release). In the ERP this is enforced with roles that conflict by rule, so the system refuses the combination; where a small team cannot split them, the compensating controls are a second approver on vendor bank changes, an independent review of new vendors and of payments to them, and a regular report of users who hold conflicting roles. It is a core internal control under SOX section 404 and the COSO framework, and auditors test it.${who || names ? ' So the combination described must not be released on one person\'s authority: another person has to approve or receive.' : ''}`;
  return { status: 'explained', verified: null, answer };
}

// an invoice in another currency than the order it cites
export function otherCurrency(text) {
  const t = String(text || '').replace(/[`*]/g, '').replace(/#(?=[A-Z]{1,4}-?\d)/g, ''); if (!/\binvoic\w*|\bbill(?:ed|s)?\b/i.test(t) || !/\b(?:PO|purchase order|order)\b/i.test(t)) return null;
  const r = orderCurrency(t); return r ? { status: 'currency_differs', verified: false, mismatches: r.mismatches, answer: r.answer.replace(/^NO, NOT AS IT STANDS:/, 'NOT A VALID MATCH:').replace('No exchange rate is given, so the gap cannot be put in figures.', `An order fixes its currency as well as its amount, and a change of currency needs an amendment to the order${/\b(?:without|no)\b[^.?]{0,30}\bamendment\b/i.test(t) ? ', which the question says was not made' : ''}. No exchange rate is given, so the gap cannot be put in figures, and at any real rate the two amounts differ.`) } : null;
}

export const orderRule = (text) => paymentTerms(text) || dutiesSplit(text) || otherCurrency(text);
