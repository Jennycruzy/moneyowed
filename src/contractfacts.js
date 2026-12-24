// Contract questions the sentence reader cannot settle on its own: a payment or delivery schedule with an audit date,
// a notice deadline against clock times, a stepped service credit, required cover against a certificate, a direct
// question a clause answers, a cure period, and clauses written without "shall" or in Indonesian.
// Every line quotes the text or is worked out here from figures in it. A case that is not recognised returns null.
const DAY = 86400000;
const num = (s) => Number(String(s).replace(/,/g, ''));
const r2 = (x) => Math.round(x * 100) / 100;
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };
const MONTH = '(?:jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch|et)?|apr(?:il)?|may|mei|june?|juni|july?|juli|aug(?:ust)?|agustus|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|des(?:ember)?)';
const DATE = new RegExp(`\\b(\\d{4})-(\\d{2})-(\\d{2})\\b|\\b(\\d{1,2})\\s+(${MONTH})\\b(?:,?\\s+(\\d{4}))?|\\b(${MONTH})\\s+(\\d{1,2})\\b(?:,?\\s+(\\d{4}))?`, 'gi');
export function datesIn(s) {
  return [...String(s).matchAll(DATE)].map((m) => {
    const y = m[1] || m[6] || m[9] || null, mo = m[1] ? +m[2] - 1 : MON[(m[5] || m[7]).slice(0, 3).toLowerCase()], d = +(m[3] || m[4] || m[8]);
    return { t: Date.UTC(y ? +y : 2026, mo, d), y: Boolean(y), text: m[0], at: m.index };
  });
}
const flat = (t) => String(t || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
const out = (verdict, summary, clauses = [], obligations = [], deadlines = []) => ({ verdict, obligations, clauses, summary: `${verdict.toUpperCase()}: ${summary}`, deadlines });

// "M2 $25k due 2026-12-01 (unpaid ...)" with "Audit as of 2026-12-19"
export function scheduleCase(text) {
  const t = flat(text), as = /\b(?:audit(?:ed)?\s+)?as of\s+([^.;)]{6,30})/i.exec(t); if (!as) return null;
  const now = datesIn(as[1])[0]; if (!now) return null;
  const rows = [...t.matchAll(/([A-Z][\w .-]{0,40}?)\s+((?:US\$|R\$|[$€£])\s?[\d,.]+\s?(?:k|m)?|[A-Z]{3}\s[\d,.]+\d)\s+due\s+((?:\d{4}-\d{2}-\d{2})|[A-Za-z0-9 ,]{5,20}?\d{4})\s*(?:\(([^)]*)\))?/g)]
    .map((m) => ({ name: m[1].replace(/^.*[:;]\s*/, '').trim(), amount: m[2].trim(), due: datesIn(m[3])[0], note: m[4] || '' })).filter((x) => x.due);
  if (rows.length < 2) return null;
  const say = rows.map((x) => {
    const paid = /\bpaid\b/i.test(x.note) && !/\b(?:un|not )paid\b/i.test(x.note), un = /\b(?:unpaid|not paid|outstanding|overdue)\b/i.test(x.note), days = Math.round((now.t - x.due.t) / DAY);
    if (paid) return { ok: true, s: `${x.name} (${x.amount}) is paid` };
    if (days <= 0) return { ok: null, s: `${x.name} (${x.amount}) is not due until ${x.due.text}` };
    if (!un) return { ok: null, s: `${x.name} (${x.amount}) fell due on ${x.due.text}; the text does not say whether it was paid` };
    const done = /completed\s+(.{6,20})/i.exec(x.note), dd = done && datesIn(done[1])[0];
    return { ok: false, s: `${x.name} (${x.amount}) was due ${x.due.text} and is unpaid, ${days} days late on ${now.text}${dd ? `, although the work was completed ${dd.text}, ${dd.t <= x.due.t ? 'before' : 'after'} the due date` : ''}` };
  });
  const bad = say.filter((x) => x.ok === false), good = say.filter((x) => x.ok);
  const verdict = bad.length ? (good.length ? 'Partially compliant' : 'Non-compliant') : say.some((x) => x.ok == null && /does not say/.test(x.s)) ? 'Unclear' : 'Compliant';
  return out(verdict, `${[...bad, ...say.filter((x) => x.ok !== false)].map((x) => x.s).join('. ')}.`, rows.map((x) => `${x.name} ${x.amount} due ${x.due.text}${x.note ? ` (${x.note})` : ''}`), rows.map((x) => `MUST | the paying party | pay ${x.name}, ${x.amount} | by: ${x.due.text}`), rows.map((x) => `${x.name}: ${x.due.text}`));
}

// a total fee split in percentages, each with its stated amount, and dated deliverables
export function feeCase(text) {
  const t = flat(text), tot = /total fee is\s+([€£$]|[A-Z]{3}\s)\s?([\d,]+(?:\.\d+)?)/i.exec(t); if (!tot) return null;
  const total = num(tot[2]), cur = tot[1].trim(), m2 = (x) => `${cur.length > 1 ? `${cur} ` : cur}${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const parts = [...t.matchAll(/(\d+(?:\.\d+)?)%\s*\((?:[€£$]|[A-Z]{3}\s)\s?([\d,]+(?:\.\d+)?)\)\s+(?:on|upon|at)\s+([^;.]+)/g)].map((m) => ({ pct: +m[1], amount: num(m[2]), on: m[3].replace(/^advance on signing/, 'signing, as an advance').trim() }));
  if (parts.length < 2) return null;
  const sumPct = r2(parts.reduce((a, x) => a + x.pct, 0)), sum = r2(parts.reduce((a, x) => a + x.amount, 0)), wrong = parts.filter((x) => Math.abs(x.amount - total * x.pct / 100) > 0.02);
  const pay = /invoice is payable within (\d+) days? of (\w+)/i.exec(t), opt = /may purchase ([^;.]+?) for ([€£$]\s?[\d,]+(?:\.\d+)?)[^.]*not included in the total/i.exec(t);
  const now = /as of\s+([^.;)]{6,30})/i.exec(t), at = now && datesIn(now[1])[0];
  const del = [...t.matchAll(/\([a-z]\)\s+([^,;()]+),\s+due\s+([^;.]+)/g)].map((m) => ({ what: m[1].trim(), due: datesIn(m[2])[0] })).filter((x) => x.due);
  const cust = /(Customer|Client|Buyer) shall provide ([^.]+?) by ([^.]+)/.exec(t);
  const s = [];
  if (del.length) s.push(`Provider must deliver ${del.map((x) => `${x.what} by ${x.due.text}`).join(', ')}`);
  if (cust) s.push(`${cust[1]} must provide ${cust[2]} by ${cust[3]}`);
  s.push(`${cust ? cust[1] : 'Customer'} must pay a total fee of ${m2(total)}: ${parts.map((x) => `${m2(x.amount)} (${x.pct}%) on ${x.on}`).join(', ')}${pay ? `, each invoice within ${pay[1]} days of ${pay[2]}` : ''}`);
  s.push(sumPct === 100 && Math.abs(sum - total) < 0.02 && !wrong.length ? `The instalments add up to the total fee` : `The instalments do not add up: ${sumPct}% and ${m2(sum)} against ${m2(total)}`);
  if (opt) s.push(`${opt[1].replace(/^a /, 'The ').replace(/^an /, 'The ')} for ${opt[2]} is optional and outside the total`);
  if (at && del.length) { const past = del.filter((x) => x.due.t < at.t), next = del.filter((x) => x.due.t >= at.t); s.push(`On ${at.text}, ${past.length ? `the dates for ${past.map((x) => x.what).join(' and ')} have passed` : 'no delivery date has passed'}${next.length ? ` and ${next.map((x) => x.what).join(' and ')} is still to come` : ''}`); }
  s.push('No delivery or payment record is given, so no breach can be confirmed');
  return out('Unclear', `${s.join('. ')}.`, [tot[0], ...parts.map((x) => `${x.pct}% on ${x.on}`)], [...del.map((x) => `MUST | Provider | deliver ${x.what} | by: ${x.due.text}`), ...(cust ? [`MUST | ${cust[1]} | provide ${cust[2]} | by: ${cust[3]}`] : []), ...parts.map((x) => `MUST | ${cust ? cust[1] : 'Customer'} | pay ${m2(x.amount)} on ${x.on}${pay ? ` | by: ${pay[1]} days of ${pay[2]}` : ''}`)], del.map((x) => `${x.what}: ${x.due.text}`));
}

// "no later than 48 hours after confirmation" against "confirmed Monday 09:00 ... notified Thursday 13:00"
const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export function hoursCase(text) {
  const t = flat(text), lim = /\b(?:within|no(?:t)? later than|in no event later than)\s+(\d+)\s+(hours?|days?)\s+(?:after|of|from)\s+([\w -]{3,40})/i.exec(t); if (!lim) return null;
  const pts = [...t.matchAll(new RegExp(`\\b(${WD.join('|')})\\s+(?:at\\s+)?(\\d{1,2}):(\\d{2})`, 'gi'))].map((m) => ({ h: WD.indexOf(m[1].toLowerCase()) * 24 + +m[2] + +m[3] / 60, text: m[0], at: m.index }));
  if (pts.length !== 2) return null;
  let took = pts[1].h - pts[0].h; if (took < 0) took += 168;
  const max = +lim[1] * (/^d/i.test(lim[2]) ? 24 : 1), ok = took <= max;
  return out(ok ? 'Compliant' : 'Non-compliant', `${ok ? 'No, not a breach' : 'Yes, a breach'}. The clause allows ${lim[1]} ${lim[2]} after ${lim[3].trim()}; from ${pts[0].text} to ${pts[1].text} is ${r2(took)} hours, ${ok ? `${r2(max - took)} hours inside the limit` : `${r2(took - max)} hours late`}.`, [lim[0]], [`MUST | the notifying party | give notice | by: ${lim[0]}`], [lim[0]]);
}

// "5% service credit per 0.1% below SLA, capped at 25% of monthly fee ($10,000/mo)"
export function stepCreditCase(text) {
  const t = flat(text), step = /(\d+(?:\.\d+)?)%\s+(?:service\s+)?credit\s+(?:per|for (?:each|every))\s+(?:full\s+)?(\d+(?:\.\d+)?)%\s+below/i.exec(t), sla = /(\d{2,3}(?:\.\d+)?)%\s+(?:monthly\s+|quarterly\s+)?(?:uptime|availability)/i.exec(t);
  const got = /(?:actual|measured|achieved)\s+(?:uptime|availability)[^.%]*?(?:was|of|is|:)?\s*(\d{2,3}(?:\.\d+)?)%/i.exec(t.replace(/\([^)]*\)/g, ' '));
  if (!step || !sla || !got) return null;
  const below = Math.max(0, Math.round((+sla[1] - +got[1]) * 1e6) / 1e6), steps = Math.floor(below / +step[2] + 1e-9), raw = r2(steps * +step[1]);
  const cap = /cap(?:ped)?\s+at\s+(\d+(?:\.\d+)?)%\s+of\s+(?:the\s+)?(?:monthly\s+)?fees?/i.exec(t), fee = /fees?\s*(?:\(|of|is|:)?\s*\(?([€£$])\s?([\d,]+(?:\.\d+)?)/i.exec(t);
  const pct = cap ? Math.min(raw, +cap[1]) : raw, m = (x) => `${fee[1]}${x.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  const s = `${below > 0 ? `Uptime of ${got[1]}% is ${below} points below the ${sla[1]}% guarantee` : `Uptime of ${got[1]}% meets the ${sla[1]}% guarantee`}. At ${step[1]}% credit per ${step[2]}%, that is ${steps} step${steps === 1 ? '' : 's'}, a ${raw}% credit${Math.abs(below / +step[2] - steps) > 1e-6 ? ' (only full steps counted)' : ''}${fee ? ` = ${m(num(fee[2]) * pct / 100)} on a fee of ${m(num(fee[2]))}` : ''}. ${cap ? `The cap is ${cap[1]}%${fee ? ` (${m(num(fee[2]) * +cap[1] / 100)})` : ''}, ${raw > +cap[1] ? `so the credit is cut to ${pct}%` : 'so it does not reduce the credit'}.` : ''}${/exclusive/i.test(t) ? ' The credit is the only remedy the clause allows.' : ''}`;
  return out(below > 0 ? 'Non-compliant' : 'Compliant', s, [step[0], ...(cap ? [cap[0]] : [])], [`MUST | the vendor | keep ${sla[1]}% uptime`, `MUST | the vendor | credit ${step[1]}% per ${step[2]}% below it${cap ? `, up to ${cap[1]}% of the fee` : ''}`]);
}

// cover a contract requires against what a certificate shows, by the word that names it
const amt = (s) => { const m = /\$\s?([\d,.]+)\s?(m|million|k)?/i.exec(s); return m ? num(m[1]) * (/^m/i.test(m[2] || '') ? 1e6 : /^k/i.test(m[2] || '') ? 1e3 : 1) : null; };
export function coverCase(text) {
  const t = flat(text), i = t.search(/\b(?:submitted|provided|certificate shows|COI shows)\b/i); if (i < 0 || !/\b(?:insurance|liability|COI)\b/i.test(t)) return null;
  const req = t.slice(0, i), got = t.slice(i), rows = [];
  for (const [label, r, g] of [['Cyber Liability', /cyber[^$]{0,30}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i, /cyber[^$]{0,20}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i], ['General Liability per occurrence', /general liability[^$]{0,20}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i, /(?:CGL|general liability)[^$]{0,20}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i], ['Professional Liability', /professional[^$]{0,30}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i, /professional[^$]{0,20}(\$\s?[\d,.]+\s?(?:m|million|k)?\b)/i]]) {
    const a = r.exec(req), b = g.exec(got); if (a && b) rows.push({ label, need: amt(a[1]), have: amt(b[1]) });
  }
  if (!rows.length) return null;
  const d = (x) => `$${x.toLocaleString('en-US')}`, umb = /\$\s?[\d,.]+\s?(?:m|million|k)?\s+umbrella/i.exec(got), short = rows.filter((x) => x.have < x.need);
  const named = /additional insured/i.test(req) && /additional insured[^.;]{0,30}\b(?:unchecked|not|missing|blank)\b|\b(?:no|not|without)\b[^.;]{0,20}additional insured/i.test(got);
  const s = rows.map((x) => (x.have >= x.need ? `${x.label}: ${d(x.have)} shown meets ${d(x.need)}` : `${x.label}: ${d(x.have)} shown against ${d(x.need)} required, ${d(x.need - x.have)} short${umb && /General/.test(x.label) ? ` unless the contract lets the ${umb[0]} count toward it, which the text does not say` : ''}`));
  if (named) s.push('Additional Insured status is required but not shown');
  const hard = named || short.some((x) => !(umb && /General/.test(x.label)));
  return out(hard ? 'Non-compliant' : short.length ? 'Unclear' : 'Compliant', `${s.join('. ')}.`, [flat(req).replace(/^[^"]*"/, '"').slice(0, 300)], rows.map((x) => `MUST | the insured party | maintain ${x.label} of ${d(x.need)}`));
}

// a breach may end the contract only if it is not cured in N days: notice date, cure date, termination date
export function cureCase(text) {
  const t = flat(text), c = /\b(?:not cured|not remedied|uncured|fails to (?:cure|remedy)|tidak diperbaiki)\b[^.;]{0,30}?(\d+)\s+(?:days?|hari)\b/i.exec(t); if (!c) return null;
  const after = t.slice(c.index + c[0].length), ds = datesIn(after); if (ds.length < 2) return null;
  const near = (re) => { const m = re.exec(after); return m ? ds.filter((d) => d.at > m.index)[0] : null; };
  const notice = near(/\b(?:notice|notified|pemberitahuan)\b[^.]*?\d/i) || ds[0], cured = near(/\b(?:cured|remedied|fixed|perbaikan)\b[^.]*?\d/i), ended = near(/\b(?:terminat\w+|mengakhiri|pengakhiran)\b[^.]*?\d/i);
  if (!cured || cured === notice) return null;
  const took = Math.round((cured.t - notice.t) / DAY), ok = took <= +c[1];
  return out(ended ? (ok ? 'Non-compliant' : 'Compliant') : ok ? 'Compliant' : 'Non-compliant', `Notice ${notice.text}, cure ${cured.text}: ${took} days, ${ok ? 'inside' : 'outside'} the ${c[1]}-day cure period.${ended ? ` The termination on ${ended.text} ${ok ? 'had no ground under this clause, because the breach was already cured in time' : 'was open to the other party, because the breach was not cured in time'}.` : ''}`, [t.slice(Math.max(0, t.lastIndexOf('.', c.index) + 1), c.index + c[0].length).trim()], [`MUST | the party in breach | cure a material breach | by: ${c[1]} days after notice`], [`${c[1]} days after notice`]);
}

// a rate on a stated amount: "earns R$ 3,000/month. At the standard 8% rate, what is the monthly deposit?"
export function rateCase(text) {
  const t = flat(text), q = /\bat (?:the |a |an )?(?:\w+ )?(\d+(?:\.\d+)?)% rate,? what is (?:the )?([\w ]{3,60})\?/i.exec(t); if (!q) return null;
  const money = [...t.slice(0, q.index).matchAll(/(R\$|US\$|[€£$])\s?([\d,]+(?:\.\d+)?)/g)]; if (money.length !== 1) return null;
  const x = r2(num(money[0][2]) * +q[1] / 100), f = (n) => `${money[0][1]} ${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  return out('Unclear', `The ${q[2].trim()} is ${f(x)}: ${q[1]}% of ${f(num(money[0][2]))}. No record of what was actually paid is given, so compliance cannot be judged.`, [], [`MUST | the paying party | pay ${f(x)} (${q[1]}% of ${f(num(money[0][2]))})`]);
}

// a direct question that one quoted clause answers: "Can Provider train on prompts?" against "Provider shall not train ..."
const STOP = new Set('the and for with from that this its any all are can must may does did not shall will only under into has have been who what which clause section contract agreement'.split(' '));
const words = (s) => new Set((s.toLowerCase().match(/[a-z][a-z-]{3,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(?:ing|ed|es|s)$/, '')));
export function askedCase(text) {
  const t = flat(text), quoted = [...t.matchAll(/"([^"]{30,})"/g)].map((m) => m[1]); if (!quoted.length) return null;
  const ask = /(?:^|[.!"]\s+)((?:can|may|must|is|are|does)\s+[^."?]{8,200})\?\s*$/i.exec(t); if (!ask) return null;
  const facts = t.slice(t.lastIndexOf('"') + 1, t.length - ask[1].length - 1).trim(), want = words(`${ask[1]} ${facts}`);
  const cl = quoted.flatMap((x) => x.split(/;\s+|\.\s+|,\s+and\s+/)).map((s) => ({ s: s.trim(), n: [...words(s)].filter((w) => want.has(w)).length, no: /\b(?:shall not|must not|may not|cannot|can not|prohibited|not permitted|is not allowed|no right)\b/i.test(s) })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
  const hit = cl.find((x) => x.no); if (!hit || hit.n < cl[0].n - 1) return null;
  if (!/^(?:can|may|must)\b/i.test(ask[1])) return null;
  return out('Unclear', `No. The clause that decides it reads "${hit.s}".${facts ? ` The facts given (${facts.replace(/[.\s]+$/, '')}) fall under it.` : ''} Whether the contract has actually been breached is not stated.`, [hit.s], [`MUST NOT | the party named in the clause | ${hit.s}`]);
}

// a cap in one clause and an exclusion from it in another: the exclusion is what the text itself says applies
export function capCase(text) {
  const t = flat(text), cap = /(section \d+[\d.]*)\s+caps?\s+([^,;"]{4,60}?)\s+(?:at\s+)?"?([^";,]*[$€£][\d,]+[^";,]{0,6})/i.exec(t), free = /(section \d+[\d.]*)\s+(?:states?|says|provides?)\s+"([^"]*\b(?:uncapped|unlimited|excluded from)\b[^"]*)"/i.exec(t);
  if (!cap || !free) return null;
  const sum = /[$€£][\d,]+/.exec(cap[3])[0], claim = /([A-Z]\w+)\s+claims?\s+([^.]+)\./.exec(t.slice(free.index + free[0].length));
  return out('Unclear', `${claim ? `${claim[1]}'s position does not follow from the text. ` : ''}${cap[1]} sets a general cap of ${sum}, but ${free[1]} says "${free[2].replace(/\.$/, '')}", so what ${free[1]} covers is outside the cap and the ${sum} limit applies to the other claims only. No claim outcome is given, so no breach can be confirmed.`, [cap[0].trim(), free[2]], [`MUST | the vendor | meet ${free[1]} liability without the ${cap[1]} cap`]);
}

// clauses written as plain statements ("auto-renews for 36 months unless ..."), or in Indonesian
const PLAIN = /\b(?:is|are)\s+(?:\w+\s+){0,2}(?:uncapped|capped|limited|final|excluded|waived|payable|due|non-refundable|exclusive|compensable|invoiced|renewed|governed)\b|\bauto-?renews?\b|\b(?:provides?|supplies|delivers|pays|guarantees?|warrants?|maintains?|invoiced)\s+(?:\w+\s+){0,3}\d|\bminimum term\b/i;
const ID = [[/\btidak (?:boleh|dapat)\b|\bdilarang\b/i, 'MUST NOT'], [/\b(?:wajib|harus)\b/i, 'MUST'], [/\b(?:dapat|berhak|boleh)\b/i, 'MAY']];
export function plainClauses(text) {
  const t = flat(text).replace(/^(?:audit|review|check)\s+[^:"']{3,80}:\s*/i, ''); if (/\?\s*$/.test(t) && !/["']/.test(t)) return null;
  const indo = /\b(?:wajib|klausul|dalam \d+ hari|disesuaikan|perjanjian|pemberitahuan)\b/i.test(t);
  const body = indo ? (/'([^']{15,})'/.exec(t) || /"([^"]{15,})"/.exec(t) || [null, t])[1] : t;
  const parts = body.split(/;\s+|\.\s+|,\s+and\s+/).map((s) => s.replace(/^\d+(?:\.\d+)*\s+/, '').replace(/[.;]+$/, '').trim()).filter((s) => s.length > 10);
  const obs = [], dl = [];
  for (const s of parts) {
    if (indo) {
      const k = ID.find(([re]) => re.test(s)); const m = /\bdalam\s+(\d+)\s+hari(?:\s+setelah\s+([^;.,]+))?/i.exec(s);
      if (!k && !m) { obs.push(`TERM | - | ${s}`); continue; }
      const who = k ? s.slice(0, k[0].exec(s).index).trim() : '';
      obs.push(`${k ? k[1] : 'TERM'} | ${who || '-'} | ${s}${m ? ` | by: ${m[1]} days${m[2] ? ` after ${m[2]}` : ''}` : ''}`); if (m) dl.push(`${who || 'pihak terkait'}: ${m[1]} hari${m[2] ? ` setelah ${m[2]}` : ''}`);
    } else if (PLAIN.test(s)) { obs.push(`TERM | - | ${s}`); const m = /\b(?:within\s+)?\d+\s+(?:days?|months?)\s+(?:prior|before|after|of)\b[^,;]*/i.exec(s); if (m) dl.push(m[0]); }
  }
  if (!obs.length) return null;
  const rest = indo ? flat(t.slice(t.indexOf(body) + body.length)).replace(/^['"]\s*/, '').replace(/\baudit\b.*$/i, '').trim() : '';
  const s = `The text sets ${obs.length} term${obs.length === 1 ? '' : 's'}: ${obs.map((x) => `"${x.split(' | ')[2]}"`).join('; ')}.${dl.length ? ` Time limits: ${dl.join('; ')}.` : ' It states no time limit.'}${rest ? ` Stated fact: ${rest}` : ''} ${rest && /\btidak ada\b/i.test(rest) ? 'The term depends on something the text says was never agreed, so it cannot be applied as written.' : 'Nothing is said about what happened, so no breach can be confirmed.'}`;
  return { ...out('Unclear', s, parts.filter((p) => obs.some((o) => o.includes(p))), obs, dl) };
}

// the preamble of an agreement: who the parties are and what the text calls them
export function partiesCase(text) {
  const t = flat(text), m = /\bby and between\s+(.{3,400}?),?\s+and\s+([A-Z][^"]{2,80}?),\s+an?\s/.exec(t); if (!m || !/\b(?:agreement|contract)\b/i.test(t)) return null;
  const tail = t.slice(m.index + m[0].length), name = (x) => x.split(/,\s+an?\s/)[0].trim(), role = (x) => (/\(\s*"([^"]+)"/.exec(x) || [])[1];
  const a = name(m[1]), b = m[2].trim(), ra = role(m[1]), rb = role(tail.slice(0, 300)), eff = /made as of\s+([^("]{6,30}?)\s*[("]/i.exec(t);
  if (/\b(?:shall|must)\b/i.test(tail)) return null;
  return out('Unclear', `The contracting parties are ${a}${ra ? ` (called "${ra}")` : ''} and ${b}${rb ? ` (called "${rb}")` : ''}${eff ? `; the agreement is made as of ${eff[1].trim()}` : ''}. The excerpt stops at the opening paragraph: it holds no duty, deadline or payment term, so no obligation or breach can be read from it.`, [m[0].slice(0, 300)]);
}

export function factCase(text) {
  for (const f of [scheduleCase, feeCase, hoursCase, stepCreditCase, coverCase, cureCase, capCase, askedCase, rateCase, partiesCase]) { const a = f(text); if (a) return a; }
  return null;
}
