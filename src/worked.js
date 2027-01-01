// Answers worked out from what the question itself states: an order against an approval limit, a service credit from its bands,
// an outage between two clock times, the tax inside a total, one record against another. Nothing is looked up.
// Each reader answers only when every part it needs is written and unambiguous; otherwise it returns null and the miner's own answer stands.
import { facts, usual, band } from './triage.js';
import { sayDate, pastAsk } from './general.js';
import { TOLD, plain } from './told.js';
import { FIRST, LATER } from './figures.js';

const num = (s) => +String(s).replace(/,/g, '');
const N = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)', CUR = '(?:(USD|EUR|GBP|INR|AUD|CAD|SGD|CHF|US\\$|A\\$|C\\$|\\$|€|£|₹|Rs\\.?)\\s?)?';
const CODE = { '$': 'USD', 'US$': 'USD', 'A$': 'AUD', 'C$': 'CAD', '€': 'EUR', '£': 'GBP', '₹': 'INR', RS: 'INR', 'RS.': 'INR' };
const code = (s) => { const k = String(s || '').toUpperCase(); return k ? CODE[k] || k : null; };
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const cash = (x, c) => `${c ? `${c} ` : ''}${r2(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pc = (x, d = 4) => `${+x.toFixed(d)}%`;
const span = (min) => { const d = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = r2(min % 60); return [d && `${d} d`, h && `${h} h`, (m || !d && !h) && `${m} min`].filter(Boolean).join(' '); };
const DONE = 'Worked out from the figures in the question; no record was read for it.';
const MO = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], MRE = MO.join('|'), cap = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();
const monthDays = (i, y) => new Date(Date.UTC(y, i + 1, 0)).getUTCDate();

// The calendar month a question is about: { label, minutes }. A year that is not written is the latest one in which that month has begun.
function monthIn(t, now) {
  const all = [...t.matchAll(new RegExp(`\\b(?:in|for|during|over|of)\\s+(${MRE})\\b(?:\\s+(\\d{4}))?`, 'gi'))]; if (new Set(all.map((m) => m[1].toLowerCase())).size !== 1) return null;
  const i = MO.indexOf(all[0][1].toLowerCase()), y = +(all.find((m) => m[2])?.[2] || (i <= now.getUTCMonth() ? now.getUTCFullYear() : now.getUTCFullYear() - 1)), d = monthDays(i, y);
  return { label: `${cap(MO[i])}${i === 1 ? ` ${y}` : ''} (${d} days)`, minutes: d * 1440 };
}
function periodIn(t, now) {
  const m = monthIn(t, now); if (m) return m;
  const d = /\b(\d{1,3})[- ]days?\s+(?:month|period|quarter|window|cycle)\b|\b(?:over|in|per|across)\s+(?:the\s+(?:last|past)\s+)?(\d{1,3})\s+days\b/i.exec(t); if (d) { const n = +(d[1] || d[2]); return n ? { label: `${n} days`, minutes: n * 1440 } : null; }
  return /\b(?:monthly|a month|per month|last month|this month|the month)\b/i.test(t) ? { label: 'a 30-day month', minutes: 43200 } : null;
}

// ---- service levels
// "outages of 17, 12 and 19 minutes; the 12 minute one was inside an agreed maintenance window": one of the listed outages is taken out.
function outagesLessOne(t, now) {
  const L = /\b(?:outages?|incidents?|interruptions?|downtimes?)\s+(?:of|lasting|that lasted)\s+((?:\d+(?:\.\d+)?(?:\s*(?:min(?:ute)?s?))?(?:\s*,\s*(?:and\s+)?|\s+and\s+)?){2,12})\s*(?:min(?:ute)?s?)?\b/i.exec(t); if (!L || !/^\s*min/i.test(t.slice(L.index + L[0].length)) && !/min/i.test(L[0])) return null;
  const mins = (L[1].match(/\d+(?:\.\d+)?/g) || []).map(Number); if (mins.length < 2) return null;
  const rest = t.slice(L.index + L[0].length), OUT = '[^.;?]{0,90}\\b(?:maintenance|excluded|exempt|(?:does|do|did|should)\\s*(?:not|n\'t)\\s+count|not counted|force majeure)\\b';
  let i = -1; const a = new RegExp(`\\bthe\\s+(\\d+(?:\\.\\d+)?)[- ]?min(?:ute)?s?(?:\\s+(?:one|outage|incident|interruption))?\\b${OUT}`, 'i').exec(rest), b = new RegExp(`\\bthe\\s+(first|second|third|fourth|last|final)(?:\\s+(?:one|outage|incident|of (?:them|these|those)))?\\b${OUT}`, 'i').exec(rest);
  if (a) { const hits = mins.map((x, k) => (x === +a[1] ? k : -1)).filter((k) => k >= 0); if (hits.length !== 1) return null; i = hits[0]; } else if (b) { i = { first: 0, second: 1, third: 2, fourth: 3, last: mins.length - 1, final: mins.length - 1 }[b[1].toLowerCase()]; }
  if (i < 0 || i >= mins.length || /\b(?:unplanned|emergency|unannounced|without notice|not agreed|was not (?:in|inside|part))\b/i.test((a || b)[0])) return null;
  const T = [...new Set([...t.matchAll(/\b(\d{2}(?:\.\d+)?)\s?%/g)].map((m) => +m[1]).filter((x) => x >= 90 && x < 100))], P = periodIn(t, now); if (T.length !== 1 || !P) return null;
  const kept = mins.filter((_, k) => k !== i), down = kept.reduce((x, y) => x + y, 0), up = 100 * (1 - down / P.minutes), ok = up >= T[0] - 1e-9, room = P.minutes * (100 - T[0]) / 100;
  return { answer: `SLA ${ok ? 'MET' : 'NOT MET'}: uptime was ${pc(up)} against ${T[0]}%. Counted downtime: ${kept.join(' + ')} = ${r2(down)} min; the ${mins[i]} minute outage does not count, as the question states. ${T[0]}% of ${P.label} allows ${r2(room)} min, so ${r2(Math.abs(room - down))} min ${ok ? 'were left' : 'too many'}. ${DONE}`,
    fields: { period: P.label, uptime_pct: +up.toFixed(4), sla_target_pct: T[0], compliant: ok } };
}
// "63 P1 tickets and 4 took longer", "78 of 80 tickets were answered within the hour", with the share the contract asks for.
function shareMet(t) {
  const CASE = '(?:tickets?|cases?|requests?|incidents?|calls?|orders?|deliveries|enquiries|inquiries|queries|jobs)', LATE = '(?:took longer|ran over|were late|was late|missed|breached|exceeded|were (?:answered|resolved|closed)?\\s*(?:outside|after|late)|went over|failed)';
  let total, good; const a = new RegExp(`\\b(\\d[\\d,]*)\\s+(?:of|out of)\\s+(?:the\\s+|our\\s+)?(\\d[\\d,]*)\\s+(?:[\\w-]+\\s+){0,3}?${CASE}\\b([^.;?]*)`, 'i').exec(t), b = new RegExp(`\\b(\\d[\\d,]*)\\s+(?:[\\w-]+\\s+){0,3}?${CASE}\\b[^.?]{0,60}?[\\s,;]+(?:and|but|of which|of these|of them|with)?\\s*(\\d[\\d,]*)\\s+(?:of (?:them|these|those)\\s+)?${LATE}\\b`, 'i').exec(t);
  if (a) { total = num(a[2]); const bad = new RegExp(LATE, 'i').test(a[3]), fine = /\b(?:within|in time|on time|inside|met)\b/i.test(a[3]); if (bad === fine) return null; good = bad ? total - num(a[1]) : num(a[1]); } else if (b) { total = num(b[1]); good = total - num(b[2]); } else return null;
  const T = [...new Set([...t.matchAll(/\b(\d{2,3}(?:\.\d+)?)\s?%/g)].map((m) => +m[1]).filter((x) => x >= 50 && x <= 100))]; if (T.length !== 1 || !(total > 0) || good < 0 || good > total) return null;
  const got = 100 * good / total, ok = got >= T[0] - 1e-9, may = Math.floor(total * (100 - T[0]) / 100 + 1e-9);
  return { answer: `SLA ${ok ? 'MET' : 'NOT MET'}: ${good} of ${total} were within the limit, which is ${pc(got, 2)} against the ${T[0]}% required. With ${total} cases, ${T[0]}% leaves room for ${may} late, and ${total - good} ${total - good === 1 ? 'was' : 'were'}. ${DONE}`, fields: { sla_target_pct: T[0], compliant: ok } };
}
// "opened Friday 16:30, first reply Monday 09:20, limit 2 business hours, 09:00 to 17:00 Monday to Friday"
const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], DAY = '(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?', CLK = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?', wd = (s) => WD.findIndex((d) => d.startsWith(s.toLowerCase().slice(0, 3))), clk = (h, m, p) => { let H = +h; if (p) H = H % 12 + (/pm/i.test(p) ? 12 : 0); return H * 60 + +(m || 0); };
function businessHours(t) {
  const lim = /\b(\d+(?:\.\d+)?|one|two|three|four|six|eight)\s+(?:business|working|office)\s+(hours?|minutes?)\b/i.exec(t); if (!lim) return null;
  const H = new RegExp(`\\b${CLK}\\s*(?:to|-|–|until|and)\\s*${CLK}\\b`, 'gi'), hrs = [...t.matchAll(H)].filter((m) => (m[2] || m[3] || m[6]) && (m[5] || m[6])); if (hrs.length !== 1) return null; const h = hrs[0], open = clk(h[1], h[2], h[3]), close = clk(h[4], h[5], h[6]);
  const dd = new RegExp(`\\b${DAY}\\s*(?:to|-|–|through)\\s*${DAY}\\b`, 'i').exec(t), rest = t.replace(h[0], ' ').replace(dd?.[0] || '\u0000', ' '); if (!(close > open)) return null;
  const from = dd ? wd(dd[1]) : 1, to = dd ? wd(dd[2]) : 5, works = (d) => (from <= to ? d >= from && d <= to : d >= from || d <= to);
  const E = [...rest.matchAll(new RegExp(`\\b${DAY}\\s*(?:at\\s+)?(?:,\\s*)?${CLK}\\b`, 'gi'))].filter((m) => m[3] || m[4]); if (E.length !== 2 || /\b(?:holiday|bank holiday)\b/i.test(t)) return null;
  const [a, b] = E.map((m) => ({ d: wd(m[1]), at: clk(m[2], m[3], m[4]), say: `${cap(WD[wd(m[1])])} ${String(Math.floor(clk(m[2], m[3], m[4]) / 60)).padStart(2, '0')}:${String(clk(m[2], m[3], m[4]) % 60).padStart(2, '0')}` }));
  let days = (b.d - a.d + 7) % 7; if (!days && b.at < a.at) days = 7; let used = 0; const parts = [];
  for (let k = 0; k <= days; k++) { const d = (a.d + k) % 7; if (!works(d)) continue; const s = Math.max(open, k === 0 ? a.at : 0), e = Math.min(close, k === days ? b.at : 1440); if (e > s) { used += e - s; parts.push(`${cap(WD[d])} ${e - s} min`); } }
  const word = { one: 1, two: 2, three: 3, four: 4, six: 6, eight: 8 }, most = (word[lim[1].toLowerCase()] ?? +lim[1]) * (/^h/i.test(lim[2]) ? 60 : 1), ok = used <= most;
  return { answer: `SLA ${ok ? 'MET' : 'NOT MET'}: from ${a.say} to ${b.say} is ${span(used)} of business time (${parts.join(' + ') || 'none'}), against a limit of ${span(most)}. Only ${h[0].trim()}, ${cap(WD[from])} to ${cap(WD[to])}, counts, so nights${from <= to && to - from < 6 ? ' and the days outside that week' : ''} are left out. ${DONE}`, fields: { compliant: ok } };
}
// "10% below 99.9% and 25% below 99.0%", with the uptime reached and the monthly fee
function creditBands(t) {
  if (!/\bcredits?\b/i.test(t) || /\b(?:capped|cap of|maximum|at most|per (?:hour|each|full|started)|for (?:each|every))\b/i.test(t)) return null;
  const P = '(\\d{1,3}(?:\\.\\d+)?)\\s?%', UNDER = '(?:below|under|less than|lower than|falls? below|drops? below|beneath)', A = [...t.matchAll(new RegExp(`${P}\\s+(?:(?!and\\b|but\\b|or\\b)[a-z]+\\s+){0,7}?${UNDER}\\s+${P}`, 'gi'))].map((m) => ({ pay: +m[1], at: +m[2], q: m[0] })), B = [...t.matchAll(new RegExp(`${UNDER}\\s+${P}\\s*(?:,|:|=|->)?\\s*(?:(?!and\\b|but\\b|or\\b)[a-z]+\\s+){0,7}?${P}`, 'gi'))].map((m) => ({ pay: +m[2], at: +m[1], q: m[0] }));
  const good = (L) => L.length && L.every((x) => x.at >= 80 && x.at <= 100 && x.pay <= 100 && (x.pay < x.at || x.pay === 100)), bands = good(A) && (A.length >= B.length || !good(B)) ? A : good(B) ? B : null; if (!bands) return null;
  if (new Set(bands.map((x) => x.at)).size !== bands.length) return null;
  let rest = t; for (const b of bands) rest = rest.replace(b.q, ' | ');
  const U = [...rest.matchAll(new RegExp(`\\b(?:uptime|availability|service|we (?:got|had|measured|saw)|delivered|achieved|actual(?:ly)?|was|came in at)\\b[^.%|?]{0,40}?${P}(?!\\s*(?:SLA|target|commitment|guarantee))|${P}\\s+(?:actual\\s+|measured\\s+)?(?:uptime|availability)\\b(?!\\s*(?:SLA|target|commitment|guarantee))`, 'gi'))].map((m) => ({ v: +(m[1] || m[2]), q: m[0] })).filter((x) => x.v >= 50 && !/\b(?:target|commit\w*|guarantee\w*|promis\w*|SLA (?:is|of))\b/i.test(x.q)); if (new Set(U.map((x) => x.v)).size !== 1) return null;
  const up = U[0].v, F = [...t.matchAll(new RegExp(`\\b(?:fees?|bill|charges?|invoice|spend|pay|paying|costs?|price|subscription)\\b[^.?%\\d]{0,25}?${CUR}${N}(?!\\s?%)|${CUR}${N}(?!\\s?%)\\s*(?:\\/|per|a|each)?\\s*(?:mo(?:nth)?(?:ly)?)?\\s*(?:fees?|bill|charges?|per month|a month|\\/month)`, 'gi'))].map((m) => ({ c: code(m[1] || m[3]), n: num(m[2] || m[4]) })).filter((x) => x.n > 0 && (x.c || x.n >= 100)), fee = new Set(F.map((x) => x.n)).size === 1 ? F[0] : null; if (new Set(F.map((x) => x.n)).size > 1) return null;
  const hit = bands.filter((x) => up < x.at).sort((x, y) => x.at - y.at)[0], top = Math.max(...bands.map((x) => x.at)), list = [...bands].sort((x, y) => y.at - x.at).map((x) => `${x.pay}% below ${x.at}%`).join(', '), base = { uptime_pct: up, sla_target_pct: top, compliant: !hit };
  if (!hit) return { answer: `NO CREDIT DUE: uptime of ${up}% is not below ${top}%, where the first credit starts (${list}). ${DONE}`, fields: base };
  return { answer: `CREDIT OWED: ${hit.pay}%${fee ? `, which is ${cash(fee.n * hit.pay / 100, fee.c)} on a fee of ${cash(fee.n, fee.c)}` : ' of the fee for the period; multiply it by that fee'}. Uptime of ${up}% is below ${hit.at}%${bands.length > 1 ? `, and of the bands (${list}) only the lowest one reached applies` : ''}. SLA NOT MET. ${DONE} Most contracts pay a credit only when it is claimed in time, so check the claim deadline.`, fields: base };
}

// the same bands, with the downtime and the month given in place of the uptime
function creditFromDowntime(t0, now) {
  const t = plain(t0); if (!/\bcredits?\b/i.test(t)) return null; const m = [...t.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?![a-z])(?:\s*(?:and\s+|,\s*)?(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)(?![a-z]))?|\b(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)\b/gi)], W = new RegExp(`\\b(${MRE})\\s+(\\d{4})\\b`, 'i').exec(t); if (m.length !== 1 || !/\b(?:down(?:time)?|outage|offline|unavailable)\b/i.test(t)) return null;
  const min = m[0][3] != null ? +m[0][3] : +m[0][1] * 60 + +(m[0][2] || 0), i = W ? MO.indexOf(W[1].toLowerCase()) : -1, P = W ? { label: `${cap(W[1])} ${W[2]} (${monthDays(i, +W[2])} days)`, minutes: monthDays(i, +W[2]) * 1440 } : periodIn(t, now); if (!P || min > P.minutes) return null; const up = +(100 * (1 - min / P.minutes)).toFixed(3);
  const r = creditBands(`${t} The availability delivered was ${up}%.`); return r && { ...r, answer: `${r.answer} Uptime: ${r2(min)} min down in ${P.label}, so 1 − ${r2(min)} / ${P.minutes} = ${up}%.`, fields: { ...r.fields, period: P.label } };
}

// ---- orders
function orderLimit(t) {
  if (/\b(?:plus|tax|VAT|GST|freight|shipping|discount|deposit|remaining|already spent)\b/i.test(t)) return null;
  const Q = [...t.matchAll(new RegExp(`\\b(\\d[\\d,]*)\\s+(?:(?!of\\b)[a-z][\\w-]*\\s+){1,5}?(?:at|@|for)\\s+${CUR}${N}\\s*(?:each|apiece|per\\s+\\w+|a\\s+piece|a\\s+unit)?`, 'gi'))].map((m) => ({ n: num(m[1]), c: code(m[2]), p: num(m[3]), each: /each|apiece|per|a (?:piece|unit)/i.test(m[0]), at: /\s(?:at|@)\s/.test(m[0]) })).filter((x) => x.each || x.at);
  if (!Q.length || Q.some((x) => !x.c && !x.each)) return null;
  const L = [...t.matchAll(new RegExp(`\\b(?:up to|limit(?:\\s+(?:is|of|was))?:?|authority(?:\\s+(?:is|of|up to))?|ceiling(?:\\s+(?:is|of))?|cap(?:\\s+(?:is|of))?|anything (?:over|above)|orders? (?:over|above))\\s+${CUR}${N}|${CUR}${N}\\s+(?:approval\\s+|spending\\s+|spend\\s+|sign-?off\\s+|purchase\\s+|order\\s+|authori[sz]ation\\s+)?(?:limit|authority|cap|ceiling|threshold)\\b`, 'gi'))].map((m) => ({ c: code(m[1] || m[3]), n: num(m[2] || m[4]) })); if (new Set(L.map((x) => x.n)).size !== 1) return null;
  const lim = L[0], cs = new Set([...Q.map((x) => x.c), lim.c].filter(Boolean)); if (cs.size > 1) return null; const c = [...cs][0] || null;
  const total = Q.reduce((s, x) => s + x.n * x.p, 0), over = r2(total - lim.n), ok = over <= 0;
  return { answer: `${ok ? 'YES, WITHIN THE LIMIT' : 'NO, OVER THE LIMIT'}: ${Q.map((x) => `${x.n.toLocaleString('en-US')} × ${cash(x.p)}`).join(' + ')} = ${cash(total, c)}, ${over === 0 ? 'exactly' : `${cash(Math.abs(over), c)} ${ok ? 'under' : 'over'}`} the limit of ${cash(lim.n, c)}. ${ok ? 'The approver can sign it alone, if the limit covers tax and delivery added later.' : 'It needs a second approval from someone with a higher limit. Splitting the order to stay under the limit breaks most purchasing rules.'} ${DONE}`, fields: { verified: ok, amount: r2(total), status: ok ? 'within_limit' : 'over_limit' } };
}
function shortDelivery(t) {
  const T = /\b(\d+(?:\.\d+)?)\s?%\s+(?:[\w-]+\s+){0,3}?(?:tolerance|allowance|variance)\b|\b(?:tolerance|allowance|variance)\s+(?:is|of|:)?\s*(?:[\w-]+\s+)?(\d+(?:\.\d+)?)\s?%/i.exec(t); if (!T || /\b(?:price|amount|invoice|value)\s+(?:tolerance|allowance|variance)\b/i.test(t)) return null; const tol = +(T[1] || T[2]);
  let got, want; const a = /\b(\d[\d,]*)\s+(?:of|out of)\s+(?:the\s+)?(\d[\d,]*)\b/i.exec(t), o = /\bordered\s+(\d[\d,]*)\b/i.exec(t), r = /\b(?:received|delivered|supplied|shipped|got)\s+(?:only\s+)?(\d[\d,]*)\b/i.exec(t);
  if (a && /\b(?:deliver\w*|receiv\w*|suppl\w*|ship\w*|arriv\w*)\b/i.test(t)) { got = num(a[1]); want = num(a[2]); } else if (o && r) { got = num(r[1]); want = num(o[1]); } else return null; if (!(want > 0) || got === want) return null;
  const p = new RegExp(`\\b(?:at|@|cost(?:ing)?|price[ds]?(?:\\s+(?:at|of|is))?)\\s+${CUR}${N}(?!\\s?%)`, 'i').exec(t), c = p && code(p[1]), price = p && (c || /\beach|per unit|apiece/i.test(t)) ? num(p[2]) : null, gap = Math.abs(want - got), share = 100 * gap / want, ok = share <= tol + 1e-9, short = got < want;
  return { answer: `${ok ? 'WITHIN TOLERANCE' : 'NO, OUTSIDE TOLERANCE'}: ${got.toLocaleString('en-US')} of ${want.toLocaleString('en-US')} is ${gap.toLocaleString('en-US')} ${short ? 'short' : 'over'}, ${pc(share, 2)}, and the order allows ${tol}% (${+(want * tol / 100).toFixed(2)} units).${price != null ? ` The ${short ? 'shortfall' : 'excess'} is worth ${cash(gap * price, c)} (${gap} × ${cash(price)}).` : ''} ${ok ? `Accept it, and pay for the ${got.toLocaleString('en-US')} units received, not the ${want.toLocaleString('en-US')} ordered.` : short ? `Pay only for the ${got.toLocaleString('en-US')} received, and ask the supplier to deliver the rest or credit it.` : 'Refuse the excess, or approve it before paying for it.'} ${DONE}`, fields: { verified: ok, status: ok ? 'within_tolerance' : 'outside_tolerance', ...(price != null ? { amount: r2(gap * price) } : {}) } };
}

// ---- uptime
const PLACE = "((?:[A-Z][\\p{L}.'-]+)(?:\\s[A-Z][\\p{L}.'-]+){0,2})", NOTPLACE = /^(?:Checks?|Probes?|Pings?|Is|The|Our|We|From|In|On|Yesterday|Today|HTTP|API|Only|And|But|If|All)$/;
function byPlace(t) {
  const L = [...t.matchAll(new RegExp(`${PLACE}\\s*(?:had|got|:|=|-|\\()?\\s*(\\d[\\d,]*)\\s*(?:of|out of|\\/)\\s*(\\d[\\d,]*)`, 'gu'))].map((m) => ({ name: m[1], ok: num(m[2]), of: num(m[3]) })).filter((x) => !NOTPLACE.test(x.name) && x.of > 0 && x.ok <= x.of); if (L.length < 2 || !/\b(?:probe|check|ping|monitor|request|uptime|up|down|ok|succe|pass|fail)\w*/i.test(t)) return null;
  if (/\b\d+\s*(?:of|\/|out of)\s*\d+\s+(?:\w+\s+)?(?:fail\w*|down|errors?|timeouts?|timed out)\b/i.test(t)) for (const x of L) x.ok = x.of - x.ok;
  const ok = L.reduce((s, x) => s + x.ok, 0), of = L.reduce((s, x) => s + x.of, 0), bad = L.filter((x) => x.ok < x.of), dead = L.filter((x) => x.ok === 0), fine = L.filter((x) => x.ok === x.of), up = 100 * ok / of, all = dead.length === L.length;
  const lead = all ? `DOWN: every check failed from all ${L.length} places` : !bad.length ? `UP: every check succeeded from all ${L.length} places` : fine.length ? `NOT DOWN, A PARTIAL PROBLEM: ${bad.map((x) => x.name).join(' and ')} saw failures while ${fine.map((x) => x.name).join(' and ')} reached it every time` : `NOT FULLY DOWN: every place saw some failures and some successes`;
  return { answer: `${lead}. ${L.map((x) => `${x.name} ${x.ok} of ${x.of} = ${pc(100 * x.ok / x.of)}`).join('; ')}. Overall ${ok} of ${of} = ${pc(up)}.${bad.length && fine.length ? ` That points to the network path or the edge serving ${bad.map((x) => x.name).join(' and ')}, not to the server itself; users there were still affected.` : ''} ${DONE}`, fields: { is_up: all ? false : true, uptime_pct: +up.toFixed(4), status: 'calculated' } };
}
function failsFrom(t) {
  if (/\d+\s*(?:of|\/)\s*\d+/.test(t)) return null; const LIST = `${PLACE}((?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)${PLACE})*`, BAD = '(?:fails?|failed|are failing|is failing|times? out|timed out|are timing out|do(?:es)? not (?:work|respond|answer)|get no (?:reply|answer)|are lost|cannot reach (?:it|us))', OK = '(?:succeeds?|succeeded|works?|are (?:fine|ok|okay|good|normal)|is (?:fine|ok|okay|good|normal)|pass(?:es)?|get through|respond|answer|reach (?:it|us))';
  const f = new RegExp(`\\b[Ff]rom\\s+(${LIST})\\s+(?:\\w+\\s+){0,3}?${BAD}\\b`, 'u').exec(t), g = new RegExp(`\\b[Ff]rom\\s+(${LIST})\\s+(?:\\w+\\s+){0,3}?${OK}\\b`, 'u').exec(t); if (!f || !g || !/\b(?:down|up|outage|reachable|wrong|problem|mean)\b/i.test(t)) return null;
  return { answer: `NOT DOWN: it answers from ${g[1]}, so the server is running. Only ${f[1]} cannot reach it, which points to the network path or a rule there: routing or an internet provider, a firewall or country block, or a DNS answer or edge site used only in that area. To settle it, run a traceroute from ${f[1]}, compare the IP address each place gets for the name, and try a real HTTPS request, since ping alone can be blocked. Users near ${f[1]} may still see it as down. ${DONE}`, fields: { is_up: true, status: 'partial' } };
}
// "unreachable from 22:47 on 3 March to 01:12 on 4 March", "3 hours 20 minutes of downtime in November"
function downFor(t, now) {
  if (!/\b(?:down(?:time)?|unreachable|offline|unavailable|outage|not reachable)\b/i.test(t) || !/\b(?:uptime|availability|how long|percentage)\b/i.test(t)) return null;
  const A = new RegExp(`\\bfrom\\s+(\\d{1,2}):(\\d{2})(?:\\s*UTC)?(?:\\s+(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MRE})(?:\\s+(\\d{4}))?)?\\s+(?:to|until|till)\\s+(\\d{1,2}):(\\d{2})(?:\\s*UTC)?(?:\\s+(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MRE})(?:\\s+(\\d{4}))?|\\s+(?:the\\s+)?(next|following)\\s+(?:day|morning))?`, 'i').exec(t);
  let min, mo = null, how = ''; const year = (i, y) => +(y || (i <= now.getUTCMonth() ? now.getUTCFullYear() : now.getUTCFullYear() - 1));
  if (A) { const s = +A[1] * 60 + +A[2], e = +A[6] * 60 + +A[7]; if (A[3] && A[8]) { const i = MO.indexOf(A[4].toLowerCase()), j = MO.indexOf(A[9].toLowerCase()), y = year(i, A[5] || A[10]); min = (Date.UTC(j < i ? y + 1 : y, j, +A[8]) - Date.UTC(y, i, +A[3])) / 60000 + e - s; if (i === j) mo = { i, y }; } else { min = e - s + (A[11] || e <= s ? 1440 : 0); if (A[3]) { const i = MO.indexOf(A[4].toLowerCase()); mo = { i, y: year(i, A[5]) }; } } if (!(min > 0)) return null; how = `${A[1].padStart(2, '0')}:${A[2]}${A[3] ? ` on ${A[3]} ${cap(A[4])}` : ''} to ${A[6].padStart(2, '0')}:${A[7]}${A[8] ? ` on ${A[8]} ${cap(A[9])}` : A[11] ? ' the next day' : ''}`; }
  else { const D = '(?:(\\d+(?:\\.\\d+)?)\\s*(?:hours?|hrs?|h)\\b)?(?:\\s*(?:and\\s+|,\\s*)?(\\d+(?:\\.\\d+)?)\\s*(?:minutes?|mins?|m)\\b)?', L = [...t.matchAll(new RegExp(`(?:\\b(?:down|offline|unreachable|unavailable)\\s+(?:for\\s+)?(?:a\\s+total\\s+of\\s+)?${D})|(?:${D}\\s+of\\s+(?:downtime|outages?))`, 'gi'))].map((m) => [m[1] || m[3], m[2] || m[4]]).filter((x) => x[0] || x[1]); if (L.length !== 1) return null; min = +(L[0][0] || 0) * 60 + +(L[0][1] || 0); if (!(min > 0)) return null; }
  // the sum is for one stated outage and no target: an SLA question is for the SLA reader
  let P = null; if (mo) P = { label: `${cap(MO[mo.i])}${mo.i === 1 ? ` ${mo.y}` : ''} (${monthDays(mo.i, mo.y)} days)`, minutes: monthDays(mo.i, mo.y) * 1440 }; else P = periodIn(t, now);
  if (!P && !/\bhow long\b/i.test(t) || !P && !A || P && min > P.minutes) return null; const up = P ? 100 * (1 - min / P.minutes) : null;
  return { answer: `${A ? `DOWN FOR ${span(min)}${min >= 60 ? ` (${r2(min)} minutes)` : ''}: ${how}. ` : ''}${P ? `UPTIME ${pc(up)}: ${r2(min)} min down in ${P.label}, ${P.minutes.toLocaleString('en-US')} min, and 1 − ${r2(min)} / ${P.minutes} = ${pc(up)}${A ? ', if this was the only outage' : ''}. ` : ''}${DONE}`, fields: { ...(P ? { uptime_pct: +up.toFixed(4) } : {}), status: 'calculated' } };
}
// ---- one reply, described
function oneReply(t) {
  const ask = /\b(?:down|up|outage|healthy|health|unhealthy|working|available)\b[^.?]*\?/i.test(t);
  if (ask && /\b(?:returned|returns|returning|got|gets?|gave|gives|sends?|sent|throws?|responded|responds|answers?|replied|status|HTTP)\b[^.?]{0,30}\b429\b/i.test(t)) { const m = /\bRetry-After\b["']?\s*(?:[:=]|header\s+(?:of|is)|of|is)?\s*["']?(\d+)/i.exec(t); return { answer: `NOT DOWN, RATE LIMITED: 429 Too Many Requests means the server is up and refused this caller for sending too many requests. ${m ? `Retry-After: ${m[1]} asks the caller to wait ${m[1]} seconds before the next request.` : 'Wait as long as the Retry-After header says, or back off with growing waits.'} It is a client limit, not an outage, so it does not count as downtime; if it happens below the rate your plan allows, raise it with the provider.`, fields: { healthy: true, status_code: 429, status: 'rate_limited' } }; }
  const five = ask && /\b(?:returned|returns|returning|got|gets?|gave|gives|sends?|sent|throws?|responded|responds|answers?|replied|HTTP)\b[^.?]{0,30}\b(50[0-4])\b/i.exec(t); if (five && !/\b(?:starting|warming|booting|initiali[sz]ing|start-?up|maintenance|ms|https?:\/\/)\b/i.test(t) && !/\d+\s*(?:of|\/|out of)\s*\d+|%/.test(t)) return { mild: true, answer: `NOT HEALTHY on that reply: ${five[1]} means ${{ 500: 'the server failed while handling the request', 501: 'the server does not support that request', 502: 'a proxy got a bad reply or none from the server behind it', 503: 'the service says it cannot handle requests now', 504: 'a proxy waited too long for the server behind it' }[five[1]]}, and it counts as a failed check${/\bdegraded\b/i.test(t) ? '; a body that says "degraded" fits that' : ''}. One failed reply is not yet an outage: repeat it two or three times a minute apart and from a second place. If it stays, treat the service as down for the requests it affects. Judged on the reply quoted in the question, not on a live check.`, fields: { healthy: false, status_code: +five[1], status: 'unhealthy' } };
  if (/\bNOT_SERVING\b/.test(t) && ask) return { answer: 'NOT HEALTHY: in the gRPC health checking protocol NOT_SERVING means the service says it cannot take requests. A 200 on the HTTP port shows only that a process is listening, so the gRPC answer decides. Take it out of the load balancer until it returns SERVING; then check the dependency or start-up step it waits for, and that the check names the right service.', fields: { healthy: false, status: 'not_serving' } };
  if (/\b503\b/.test(t) && /\b(?:starting|warming|booting|initiali[sz]ing|start-?up)\b/i.test(t) && /\b(?:deploy\w*|restart\w*|release\w*|roll-?out|boot|start)\b/i.test(t) && ask) { const m = /\b(\d+)\s*(seconds?|secs?|s|minutes?|mins?)\b/i.exec(t); return { answer: `NOT AN OUTAGE IF THE INSTANCE GETS NO TRAFFIC YET: a 503 that says "starting" is the right answer from an instance that is not ready${m ? `, here for ${m[1]} ${/^s/i.test(m[2]) ? 'seconds' : 'minutes'}` : ''} after a deploy. It is an outage for users if requests are sent to it in that time, for example with one instance or when the old ones stop first. Use a readiness check to keep it out of rotation until it returns 200, start new instances before stopping old ones, and use a separate liveness check so that it is not restarted while it starts.`, fields: { healthy: false, status_code: 503, status: 'starting' } }; }
  return null;
}

// ---- accounts
function taxInside(t) {
  const TAX = '(?:GST|VAT|sales tax|tax|HST|IVA|TVA|MwSt)', r = new RegExp(`\\b(?:includ(?:es|ing|ed|e|sive of)|incl\\.?|with|inclusive of)\\s+(?:an?\\s+)?(?:(\\d+(?:\\.\\d+)?)\\s?%\\s*(${TAX})|(${TAX})\\s*(?:at|of|@)?\\s*\\(?(\\d+(?:\\.\\d+)?)\\s?%)`, 'i').exec(t) || new RegExp(`\\b(\\d+(?:\\.\\d+)?)\\s?%\\s*(${TAX})\\s*(?:is\\s+)?(?:included|inclusive)\\b`, 'i').exec(t); if (!r) return null;
  if (!/\b(?:how much|what)\b[^?]*\b(?:net|tax|VAT|GST|HST|before)\b[^?]*\?|\b(?:split|work out|calculate|find)\b[^.?]*\b(?:net|tax|VAT|GST)\b/i.test(t)) return null;
  const rate = +(r[1] || r[4]), name = r[2] || r[3], A = [...t.replace(/\d+(?:\.\d+)?\s?%/g, ' % ').matchAll(new RegExp(`(?<![\\w-])${CUR}${N}(?![\\w%-])`, 'gi'))].map((m) => ({ c: code(m[1]), n: num(m[2]) })).filter((x) => x.c || x.n >= 10); if (A.length !== 1 || !(rate > 0 && rate < 60)) return null;
  const { c, n } = A[0], net = r2(n / (1 + rate / 100)), tax = r2(n - net), label = /tax/i.test(name) ? 'tax' : name;
  return { answer: `NET ${cash(net, c)}, ${label.toUpperCase()} ${cash(tax, c)}: the total of ${cash(n, c)} already holds the ${rate}% ${label}, so net = ${n} ÷ ${+(1 + rate / 100).toFixed(4)} = ${cash(net)} and ${label} = ${cash(n)} − ${cash(net)} = ${cash(tax)}. Taking ${rate}% of the total (${cash(n * rate / 100)}) would be wrong, because the rate applies to the net amount. ${DONE}`, fields: { currency: c, status: 'calculated' } };
}
// two records of one balance or invoice that differ, and why they might
function twoRecords(t) {
  if (!/\b(?:why|cause|reason|went wrong|wrong|explain|difference|differ|mistake|error|happened)\b/i.test(t)) return null;
  const SRC = '(?:ledger|statement|books?|system|records?|supplier|vendor|bank|account|ERP)', bare = t.replace(/\b[A-Z]{2,}[-\s]?\d+(?:-\d+)*\b(?![.,]\d)/g, (m) => (/^(?:USD|EUR|GBP|INR|AUD|CAD|SGD|CHF)/.test(m) ? m : ' ')), A = [...bare.matchAll(new RegExp(`(?<![\\w-])${CUR}${N}(?![\\w%-])`, 'gi'))].map((m) => ({ c: code(m[1]), n: num(m[2]) })); if (A.length !== 2 || A[0].n === A[1].n || new Set((t.toLowerCase().match(new RegExp(`\\b${SRC}\\b`, 'gi')) || [])).size < 2) return null;
  const [a, b] = A.map((x) => x.n), c = A[0].c || A[1].c; if (A[0].c && A[1].c && A[0].c !== A[1].c) return null; const d = r2(Math.abs(a - b)), dig = (x) => x.toFixed(2).replace(/\D/g, ''), [x, y] = [dig(a), dig(b)], big = Math.max(a, b), small = Math.min(a, b);
  const off = x.length === y.length ? [...x].map((ch, i) => (ch !== y[i] ? i : -1)).filter((i) => i >= 0) : [], swap = off.length === 2 && x[off[0]] === y[off[1]] && x[off[1]] === y[off[0]], slip = Math.abs(big / small - 10) < 1e-9 || Math.abs(big / small - 100) < 1e-9;
  const why = swap ? `SWAPPED DIGITS are the likely cause: ${a.toLocaleString('en-US')} and ${b.toLocaleString('en-US')} hold the same digits with ${x[off[0]]} and ${x[off[1]]} changed round, and the difference divides by 9 (${d} ÷ 9 = ${+(d / 9).toFixed(2)}), the usual sign of a typing mistake. Open the original document to see which record is right, then correct the other` : slip ? 'A MISPLACED DECIMAL POINT is the likely cause: one figure is exactly ' + Math.round(big / small) + ' times the other. Open the original document and correct the wrong record' : off.length === 1 ? 'ONE MISTYPED DIGIT is a likely cause: the two figures differ in a single digit. Open the original document and correct the wrong record' : `The figures alone do not show the cause. Look for one entry of ${cash(d, c)}, or two that make it up, on one side only: an invoice, payment or credit note not yet posted, tax or freight left out, or an entry of ${cash(d / 2, c)} posted on the wrong side`;
  return { answer: `DIFFERENCE ${cash(d, c)}. ${why}. ${DONE}`, fields: { reconciled: false, discrepancy: d, currency: c, status: 'mismatch' } };
}
// opening balance + invoices − credit notes − payments
function rollForward(t) {
  if (!/\bopening\b/i.test(t) || !/\b(?:supplier|vendor|payables?|creditor|customer|receivables?|statement|closing|account)\b/i.test(t) || !/\b(?:closing|end(?:ing)?)\s+(?:\w+\s+)?balance\b/i.test(t)) return null;
  const one = (w) => { const L = [...t.matchAll(new RegExp(`\\b(?:${w})\\b[^\\d.;,?$€£]{0,25}?${CUR}${N}`, 'gi'))]; return L.length > 1 ? undefined : L[0] ? { c: code(L[0][1]), n: num(L[0][2]) } : null; };
  const o = one('opening'), i = one('(?:new\\s+)?(?:invoices?|purchases|billed)'), k = one('credit\\s+notes?|credits|returns'), p = one('payments?|paid'), e = one('(?:closing|ending|end)\\s+balance'); if ([o, i, k, p, e].includes(undefined) || !o || !i || !p && !k || /\b(?:discount|interest|write-?off|adjustment|debit note|refund|tax)\b/i.test(t)) return null;
  const seen = [o, i, k, p, e].filter(Boolean), all = [...t.matchAll(new RegExp(`(?<![\\w-])${CUR}${N}(?![\\w%-])`, 'gi'))].filter((m) => m[1] || num(m[2]) >= 100); if (all.length !== seen.length) return null; const cs = new Set(seen.map((x) => x.c).filter(Boolean)); if (cs.size > 1) return null;
  const c = [...cs][0] || null, sum = r2(o.n + i.n - (k?.n || 0) - (p?.n || 0)), line = `${cash(o.n)} opening + ${cash(i.n)} invoices${k ? ` − ${cash(k.n)} credit notes` : ''}${p ? ` − ${cash(p.n)} payments` : ''} = ${cash(sum, c)}`, gap = e ? r2(e.n - sum) : 0;
  return { answer: e ? `${gap ? `DOES NOT RECONCILE: the closing balance should be ${cash(sum, c)}, and ${cash(e.n, c)} is stated, a difference of ${cash(Math.abs(gap), c)}` : `RECONCILES: the closing balance of ${cash(sum, c)} is right`}. ${line}. ${DONE}` : `CLOSING BALANCE ${cash(sum, c)}: ${line}. A supplier statement that shows another figure has an invoice, payment or credit note that one side has not posted. ${DONE}`, fields: { reconciled: e ? !gap : null, discrepancy: e ? Math.abs(gap) : null, mismatches: [], matched: [], currency: c, status: 'calculated' } };
}

// ---- what to fix first, for two findings told in words
function whichFirst(t) {
  if (/\bCVE-\d{4}-\d+/i.test(t) || !/\b(?:first|priorit\w*|before the other|more urgent|which one)\b/i.test(t)) return null;
  const head = /^[^:]*\b(?:first|priorit\w*|more urgent)\b[^:]*:\s*/i, body = (head.test(t) ? t.replace(head, '') : t).replace(/\s*[,:;-]\s*(?:which|what)\b[^,.?!]*\?\s*$/i, '.').replace(/[^.?!:]*\b(?:which|what)\b[^.?!]*\?/gi, ' ').replace(/^\s*(?:we\s+(?:found|have|got)|our (?:scan|test|pentest) found|there (?:is|are))\s+/i, '').replace(/^[^:]*\bfindings?:\s*/i, '').trim(), P = body.split(/\s*,?\s+(?:or|and|versus|vs\.?)\s+(?=(?:an?|the|one|critical|high|medium|low|outdated|old)\b)/i).map((x) => x.replace(/[\s.,;:?]+$/, '')).filter((x) => x.length > 8); if (P.length !== 2) return null;
  const F = P.map((x) => { const f = facts(x), u = usual(x), say = /\b(critical|high|medium|low)\b/i.exec(x), off = f.shut || /\b(?:decommissioned|powered off|switched off|turned off|shut down|unplugged|retired)\b/i.test(x), num1 = /(?<![\d.])(10\.0|\d\.\d)(?![\d.])/.exec(x), s = f.cvss ?? (num1 ? +num1[1] : null) ?? u?.score ?? ({ critical: 9, high: 7.5, medium: 5, low: 2 }[say?.[1].toLowerCase()] ?? null); return { x, s, kind: u?.kind, off, open: off ? false : f.exposed, vital: f.vital, used: f.used }; });
  if (F.some((f) => f.s == null)) return null; const w = (f) => (f.off ? 0.5 : f.s * (f.open === true ? 1 : f.open === false ? 0.6 : 0.85) * (f.vital === false ? 0.7 : 1) * (f.used ? 1.3 : 1)), [a, b] = [...F].sort((p, q) => w(q) - w(p)); if (w(a) < w(b) * 1.2) return null;
  const why = (f) => [`${band(f.s)}, ${f.s.toFixed(1)}`, f.off ? 'switched off, so nobody can reach it' : f.open === true ? 'open to the internet' : f.open === false ? 'internal only' : null, f.vital ? 'on an important system' : null, f.used ? 'being exploited' : null].filter(Boolean).join('; ');
  return { answer: `FIRST: ${a.x} (${why(a)}). SECOND: ${b.x} (${why(b)}). ${b.off ? 'A score measures how bad a flaw is when it can be reached. Before the switched-off machine is ever started again, patch it or wipe it; keep it on the list until then' : `The first is the more serious one where it stands${b.open === false && a.open !== false ? ', and the second can be reached only from inside' : ''}, so the second can wait for the normal patch cycle`}. Scores the question does not give are the usual ones for that kind of flaw; no record was read for it.`, fields: { first: a.x, order: [a.x, b.x], status: 'ranked', findings: [a, b].map((f, i) => ({ rank: i + 1, finding: f.x, cvss_base_score: f.s, known_exploited: f.used ?? null, action: f === a ? 'fix now' : f.off ? 'before it is started again' : 'next patch cycle' })) } };
}
// "Was CVE-X in the KEV list on 1 October 2023?": the date it was added, read by the miner, settles it
function kevOn(t, body, now) {
  if (!/\b(?:was|were|had)\b/i.test(t) || /\b(?:prioriti\w*|which first|fix|patch\w*|rank)\b/i.test(t)) return null;
  if (!/\bKEV\b|\bexploited (?:vulnerabilities )?(?:list|catalog(?:ue)?)\b/i.test(t) || (t.match(/\bCVE-\d{4}-\d+/gi) || []).length !== 1) return null; const p = pastAsk(t, now), key = typeof body.answer === 'string' ? body.answer : ''; if (!p) return null;
  const m = /in CISA KEV since (\d{4}-\d{2}-\d{2})/.exec(key), id = /\bCVE-\d{4}-\d+/i.exec(t)[0].toUpperCase(); if (!m) return null;
  const lead = p.iso === p.end ? (m[1] > p.end ? `NO: ${id} was not in CISA's Known Exploited Vulnerabilities list on ${p.say}; it was added on ${sayDate(m[1])}` : `YES: ${id} was in CISA's Known Exploited Vulnerabilities list on ${p.say}; it was added on ${sayDate(m[1])}`) : m[1] > p.end ? `NO: ${id} was not yet in CISA's Known Exploited Vulnerabilities list in ${p.say}; it was added on ${sayDate(m[1])}` : `YES: ${id} was in CISA's Known Exploited Vulnerabilities list ${m[1] > p.iso ? `for part of ${p.say}` : `in ${p.say}`}; it was added on ${sayDate(m[1])}`;
  return { answer: `${lead}. TODAY: ${key}`, fields: {} };
}
function passwordStore(t) {
  if (!/\bpasswords?\b/i.test(t) || !/\b(?:stor\w*|sav\w*|keep|kept|hash\w*|encrypt\w*)\b/i.test(t) || !/\?|\b(?:check|review)\b/i.test(t) || /[{};]|\b(?:compar\w*|difference|versus|vs)\b/i.test(t)) return null;
  const good = /\b(?:argon2\w*|bcrypt|scrypt|PBKDF2)\b/i.exec(t), m = /\b(MD5|SHA-?1|SHA-?(?:256|384|512)|SHA-?2|NTLM|plain ?text|clear ?text|base64|AES(?:-?\d+)?)\b/i.exec(t); if (!m || good) return null;
  const k = m[1], plain = /plain|clear|base64/i.test(k), aes = /AES/i.test(k), salted = /\bsalted\b/i.test(t) && !/\b(?:un|not )salted\b|\bunsalted\b/i.test(t), none = /\bunsalted\b|\b(?:without|no) (?:a )?salt\b|\bnot salted\b/i.test(t);
  return { answer: `NO, NOT ACCEPTABLE (high, ${plain ? 'CWE-256' : aes ? 'CWE-257' : none ? 'CWE-916 and CWE-759' : 'CWE-916'}): ${plain ? `${k} passwords can be read by anyone who gets the table` : aes ? `${k} encryption is reversible, so whoever takes the key as well reads every password` : `${k} is made to be fast, so a graphics card tries billions of guesses a second against a stolen table${none ? ', and with no salt equal passwords have equal hashes and ready-made tables break common ones at once' : salted ? '; a salt stops ready-made tables but does not slow the guessing' : ''}`}. Fix: use Argon2id (or scrypt or bcrypt), each password with its own random salt. Move over now by wrapping the ${plain || aes ? 'stored values: hash them all with Argon2id and delete the readable copies' : 'old hashes in Argon2id, then replace each with a direct Argon2id hash at the next login'}. If the table may have leaked, reset the passwords. Judged from what the question states; no code was read.`, fields: { verdict: 'fail', vulnerability_count: 1, issues: [plain ? 'CWE-256' : aes ? 'CWE-257' : 'CWE-916'], findings: [{ id: plain ? 'CWE-256' : aes ? 'CWE-257' : 'CWE-916', severity: 'high', title: 'passwords stored in a form that can be recovered', package: null, fixed_in: null }], status: 'assessed' } };
}
function sortCode(t) {
  const m = /\bsort[- ]?code\b[^\d]{0,20}(\d{2})[- ]?(\d{2})[- ]?(\d{2})(?!\d)/i.exec(t) || /(?<!\d)(\d{2})[- ](\d{2})[- ](\d{2})(?!\d)[^.?]{0,20}\bsort[- ]?code\b/i.exec(t); if (!m) return null;
  return { answer: `FORMAT VALID, NOT CONFIRMED: ${m[1]}-${m[2]}-${m[3]} is six digits, the right form for a UK sort code. A sort code has no check digit of its own, so the number alone cannot show that it is in use. This miner holds no list of UK sort codes and does not name the bank. To confirm it, use the free sort code checker of Pay.UK, which reads the official directory, and before paying a new payee use Confirmation of Payee in your bank's app, which compares the name with the account.`, fields: { valid: null, status: 'format_valid' } };
}

// "What does a TTL of 300 mean?"
function ttlMeans(t) {
  const m = /\bTTL\b\s*(?:value\s*)?(?:of|is|=|:)?\s*(\d{1,7})\b/i.exec(t); if (!m || !/\b(?:mean\w*|how long|what is)\b/i.test(t) || /\b[a-z0-9-]+\.[a-z]{2,}\b/i.test(t) || (t.match(/\d+/g) || []).length > 1) return null; const s = +m[1];
  return { answer: `A TTL of ${s} lets a resolver keep the record for ${s} seconds${s >= 60 ? ` (${s % 86400 === 0 ? `${s / 86400} d` : span(s / 60)})` : ''} before it must ask the authoritative server again. So after a change, some users can still get the old address for up to that long. ${s === 0 ? 'Zero asks resolvers not to keep it at all.' : s <= 600 ? 'It is a short TTL: changes are seen quickly, at the cost of more lookups; it suits a record you are about to move.' : 'A longer TTL means fewer lookups but slower changes; lower it at least one old TTL before a move.'} General answer from the DNS standard (RFC 1035); no record was read for it.`, fields: { status: 'explained' } };
}

const EMPTY = /^(?:NOT |SLA NOT ASSESSED|No provider held|The question (?:names|gives) no|National bank codes|DOES NOT RECONCILE: \d+ points? do|A THREE-WAY MATCH compares)/, any = () => true, blank = (a) => EMPTY.test(a);
// for each miner: the readers, and which of the miner's own answers each may replace
const BY = {
  'sla-terms': [[outagesLessOne, any], [creditBands, any], [creditFromDowntime, any], [businessHours, blank], [shareMet, blank]],
  links: [[orderLimit, (a) => /^NOT VERIFIED: the question gives/.test(a)], [shortDelivery, any]],
  provider: [[oneReply, any], [byPlace, blank], [failsFrom, blank], [downFor, blank]], outages: [[oneReply, any], [byPlace, blank], [failsFrom, blank], [downFor, blank]],
  triage: [[kevOn, any], [whichFirst, blank]], cve: [[kevOn, any]], 'security-review': [[passwordStore, blank]],
  'invoice-match': [[taxInside, blank], [rollForward, any], [twoRecords, blank]], 'payment-number': [[sortCode, any]], dns: [[ttlMeans, any]],
};
export function worked(unit, question, body, now = new Date()) {
  const t = String(question || '').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim(); if (!(BY[unit] || TOLD[unit] || FIRST[unit] || LATER[unit]) || !t || t.length > 900 || !body || typeof body.answer !== 'string') return null;
  for (const [f, may] of [...(FIRST[unit] || []).map(([g, may]) => [(x) => g(x, body), may]), ...(TOLD[unit] || []).map(([g, may]) => [(x) => g(x, body), may]), ...(BY[unit] || []), ...(LATER[unit] || []).map((g) => [g, (a) => blank(a) && !/^DOES NOT RECONCILE/.test(a)])]) { if (!may(body.answer, body)) continue; const r = f === kevOn ? f(t, body, now) : f(t, now); if (r && !(r.mild && !blank(body.answer))) return { ...body, ...r.fields, ...(body.explanation != null ? { explanation: r.answer } : {}), ...(body.summary != null ? { summary: r.answer } : {}), answer: r.answer }; }
  return null;
}
