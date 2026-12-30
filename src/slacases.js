// SLA questions whose measure is not a month's downtime: clock times of one incident, a target that holds for every
// single day, a ticket clock that pauses, and several limits at once (packet loss, latency, on-time share).
// Every figure is copied from the question or worked out here from figures that are. Anything else returns null.
import { readPeriod } from './slaterms.js';

const n = (s) => Number(String(s).replace(/,/g, ''));
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const toMin = (v, u) => n(v) * (/^d/i.test(u) ? 1440 : /^h/i.test(u) ? 60 : /^s/i.test(u) ? 1 / 60 : 1);
const say = (m) => { const x = Math.round(m * 100) / 100; if (x < 60) return `${x} minutes`; const h = Math.floor(x / 60), r = Math.round((x - h * 60) * 100) / 100; return r ? `${h} h ${r} min` : `${h} h`; };
const UNIT = '(days?|hours?|hrs?|h|minutes?|mins?|min|seconds?)';
const done = (checks, lines, extra = {}) => ({ checks, lines, compliant: checks.every((c) => c.met), uptime_pct: null, sla_target_pct: null, ...extra });

// "opened 09:10, first response 09:32, service restored 13:30. Respond within 30 minutes, restore within 4 hours"
export function clockCase(t) {
  const at = (re) => { const m = re.exec(t); return m ? +m[1] * 60 + +m[2] : null; };
  const open = at(/\b(?:opened|raised|reported|logged|started|began)\s+(?:at\s+)?(\d{1,2}):(\d{2})/i); if (open == null) return null;
  const rows = [
    ['response', at(/\b(?:first response|responded|response|acknowledged|first reply)\s+(?:at\s+)?(\d{1,2}):(\d{2})/i), new RegExp(`\\b(?:respon(?:d|se)|acknowledge(?:ment)?)\\b[^.;,\\d]{0,25}(?:within|in|under|of|:)\\s*(\\d+(?:\\.\\d+)?)\\s*-?\\s*${UNIT}\\b`, 'i')],
    ['restore', at(/\b(?:service restored|restored|resolved|fixed|closed)\s+(?:at\s+)?(\d{1,2}):(\d{2})/i), new RegExp(`\\b(?:restor(?:e|ation)|resolv(?:e|ed)|resolution|fix)\\b[^.;,\\d]{0,25}(?:within|in|under|of|:)\\s*(\\d+(?:\\.\\d+)?)\\s*-?\\s*${UNIT}\\b`, 'i')],
  ];
  if (/\b(?:next|following|previous) day\b|business (?:hours|days)|working (?:hours|days)|\b(?:paused|on hold|clock stop)/i.test(t)) return null;   // the clock is not one continuous day
  const M = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*', dates = new Set((t.match(new RegExp(`\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2} ${M}\\b|\\b${M} \\d{1,2}\\b`, 'gi')) || []).map((x) => x.toLowerCase()));
  if (dates.size > 1) return null;   // clock times on different dates
  const checks = [], lines = [];
  for (const [name, when, re] of rows) {
    const l = re.exec(t); if (when == null || !l) continue;
    const took = (when - open + 1440) % 1440, limit = toMin(l[1], l[2]), met = took <= limit;
    checks.push({ check: name, met, actual_minutes: took, limit_minutes: limit });
    lines.push(`the ${name} took ${say(took)} against ${say(limit)}, ${met ? 'met' : `missed by ${say(took - limit)}`}`);
  }
  return checks.length ? done(checks, lines) : null;
}

// "at least 99.0% availability on every single day ... clean except day 27, with 18 minutes down"
export function dailyCase(t) {
  if (!/\b(?:every|each)\s+(?:single\s+|calendar\s+)?day\b|\bper[- ]day basis\b|\bmeasured (?:daily|per day)\b/i.test(t)) return null;
  const target = /(\d{2,3}(?:\.\d+)?)\s*%/.exec(t); if (!target) return null;
  const down = [...t.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*-?\\s*${UNIT}\\s+(?:of\\s+)?(?:down\\b|downtime|outage|unavailab)`, 'gi'))].map((m) => toMin(m[1], m[2]));
  if (!down.length) return null;
  const worst = Math.max(...down); if (worst > 1440) return null;
  const up = r4((1440 - worst) / 1440 * 100), met = up >= +target[1], day = /\bday\s+(\d{1,2})\b/i.exec(t);
  return done([{ check: 'uptime', met, uptime_pct: up, target_pct: +target[1] }], [`${day && down.length === 1 ? `day ${day[1]}` : 'the worst day'} had ${say(worst)} down, which is ${up}% uptime for that day against a ${+target[1]}% target for every day`], { uptime_pct: up, sla_target_pct: +target[1], period: day && down.length === 1 ? `day ${day[1]} (judged day by day)` : 'worst single day' });
}

// a ticket open for 600 minutes whose clock stopped for waits of 35, 205 and 115 minutes, against 240 active minutes
export function pausedCase(t) {
  const open = new RegExp(`\\b(?:open|elapsed|took|lasted)\\s+(?:for\\s+)?(?:a total of\\s+)?(\\d[\\d,]*(?:\\.\\d+)?)\\s*${UNIT}\\b`, 'i').exec(t);
  const wait = /\b(?:clock\s+(?:stops?|stopped|paused?|pauses)|paused|on hold|excluding|waits?)\b([^.]*?\d[^.]*)/i.exec(t), lim = new RegExp(`(?:\\bat\\s+|\\bwithin\\s+|\\bunder\\s+|\\blimit (?:is|of)\\s+|\\btarget (?:is|of)\\s+)(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:active\\s+)?${UNIT}\\b`, 'i').exec(t);
  if (!open || !wait || !lim || /\bdoes not (?:stop|pause)|\boverlapping\b(?<!non-overlapping)/i.test(t)) return null;
  const list = new RegExp(`((?:\\d+(?:\\.\\d+)?\\s*(?:,|and|,\\s*and)\\s*)*\\d+(?:\\.\\d+)?)\\s*${UNIT}\\b`, 'i').exec(wait[1]); if (!list) return null;
  const parts = list[1].match(/\d+(?:\.\d+)?/g).map((x) => toMin(x, list[2])), count = /\b(one|two|three|four|five|six)\b[^.]*\bwaits?\b/i.exec(t);
  if (count && WORD[count[1].toLowerCase()] !== parts.length && !/exactly one|one urgent/i.test(count[0])) return null;
  const total = toMin(open[1], open[2]), off = parts.reduce((a, b) => a + b, 0), active = total - off, limit = toMin(lim[1], lim[2]); if (active < 0) return null;
  const met = active <= limit;
  return done([{ check: 'time', met, actual_minutes: active, limit_minutes: limit }], [`${total} minutes open less ${parts.join(' + ')} = ${off} minutes of waiting leaves ${active} active minutes against a ${limit}-minute limit${met ? '' : `, ${active - limit} over`}`]);
}

// limits written with a sign, each matched to a measured figure of the same kind
export function limitsCase(t) {
  const lims = [...t.matchAll(/([A-Za-z][\w -]{2,40}?)\s*(>=|≥|<=|≤|<|>)\s*(\d+(?:\.\d+)?)\s*(%|ms\b)/g)].map((m) => ({ name: m[1].replace(/^.*\b(?:promises|requires|target|and|of|both|sla)\s+/i, '').trim(), op: m[2], limit: +m[3], unit: m[4], quote: m[0] }));
  if (!lims.length || lims.some((l) => /uptime|availab/i.test(l.name))) return null;
  let rest = t; for (const l of lims) rest = rest.replace(l.quote, ' ');
  const checks = [], lines = [];
  for (const l of lims) {
    let v = null, from = '';
    if (l.unit === 'ms') { const all = [...rest.matchAll(/(\d+(?:\.\d+)?)\s*ms\b/g)]; if (all.length === 1) v = +all[0][1]; }
    else {
      const key = l.name.toLowerCase().split(/\s+/).at(-1), hit = [...rest.matchAll(/(\d+(?:\.\d+)?)\s*%\s*([a-z]+)?/gi)].filter((m) => (m[2] || '').toLowerCase() === key || new RegExp(`${key.replace(/[^\w-]/g, '')}\\s+(?:was|of|is|at|:|=)\\s*$`, 'i').test(rest.slice(0, m.index)));
      if (hit.length === 1) v = +hit[0][1];
      const share = /(\d[\d,]*)\s+(?:[\w-]+\s+){0,6}?out of\s+(\d[\d,]*)/i.exec(rest);
      if (v == null && share && lims.length === 1 && n(share[1]) <= n(share[2])) { v = r4(n(share[1]) / n(share[2]) * 100); from = `${share[1]} of ${share[2]} = `; }
    }
    if (v == null) return null;
    const met = { '>=': v >= l.limit, '≥': v >= l.limit, '<=': v <= l.limit, '≤': v <= l.limit, '<': v < l.limit, '>': v > l.limit }[l.op], u = l.unit === 'ms' ? ' ms' : '%';
    checks.push({ check: 'limit', name: l.name, met, actual: v, limit: l.limit });
    lines.push(`${l.name} was ${from}${v}${u} against ${/>|≥/.test(l.op) ? 'at least' : /=|≤/.test(l.op) ? 'at most' : 'less than'} ${l.limit}${u}, ${met ? 'met' : 'missed'}`);
  }
  return done(checks, lines);
}

// "95% of messages within 60 minutes. Reply times in minutes: 12, 45, 58, ..." : the share is counted from the list
export function listedTimesCase(t) {
  const lim = new RegExp(`\\bwithin\\s+(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\s+(?:for|in|on)\\s+(?:at least\\s+)?(\\d{1,3}(?:\\.\\d+)?)\\s*%`, 'i').exec(t), alt = lim ? null : new RegExp(`(\\d{1,3}(?:\\.\\d+)?)\\s*%\\s+of\\s+[^.;%]{2,50}?\\bwithin\\s+(\\d+(?:\\.\\d+)?)\\s*${UNIT}`, 'i').exec(t);
  const list = /\btimes?\s*(?:in|\()\s*(minutes?|mins?|hours?|seconds?)\)?\s*:\s*((?:\d+(?:\.\d+)?\s*,\s*(?:and\s+)?){2,}\d+(?:\.\d+)?)/i.exec(t);
  if (!(lim || alt) || !list) return null;
  const limit = lim ? toMin(lim[1], lim[2]) : toMin(alt[2], alt[3]), pct = +(lim ? lim[3] : alt[1]);
  const all = list[2].match(/\d+(?:\.\d+)?/g).map((x) => toMin(x, list[1])), late = all.filter((x) => x > limit), share = r4((all.length - late.length) / all.length * 100), met = share >= pct;
  return done([{ check: 'share', met, share_pct: share, target_pct: pct }], [`${all.length - late.length} of ${all.length} were within ${say(limit)}, which is ${share}% against a ${pct}% target${late.length ? ` (late: ${late.slice(0, 5).map(say).join(', ')}${late.length > 5 ? ' and more' : ''})` : ''}`]);
}

// "99% of events delivered within 5 seconds" against "99.3% delivered within 5s": a share on time, not uptime
export function shareWithinCase(t) {
  const m = new RegExp(`(\\d{1,3}(?:\\.\\d+)?)\\s*%\\s+of\\s+((?:[a-z]+\\s+){1,4}?)within\\s+(\\d+(?:\\.\\d+)?)\\s*(${UNIT.slice(1, -1)}|s|m)\\b`, 'i').exec(t); if (!m) return null;
  const rest = t.slice(m.index + m[0].length), hits = [...rest.matchAll(new RegExp(`(\\d{1,3}(?:\\.\\d+)?)\\s*%\\s+(?:were\\s+|was\\s+)?[a-z]*\\s*within\\s+(\\d+(?:\\.\\d+)?)\\s*(${UNIT.slice(1, -1)}|s|m)\\b`, 'gi'))].filter((x) => toMin(x[2], x[3]) === toMin(m[3], m[4]));
  if (hits.length !== 1) return null;
  const met = +hits[0][1] >= +m[1];
  return done([{ check: 'share', met, share_pct: +hits[0][1], target_pct: +m[1] }], [`${+hits[0][1]}% of ${m[2].trim()} within ${m[3]} ${m[4]} against a target of ${+m[1]}%, ${met ? 'met' : 'missed'}`]);
}

// "may terminate if the 99.9% monthly SLA is breached in any 3 months within a rolling 6-month window", with the months listed
export function repeatBreachCase(t) {
  const NUM = '(\\d+|two|three|four|five|six)', k = new RegExp(`(\\d{2,3}(?:\\.\\d+)?)\\s*%[^.;]{0,60}?\\bin\\s+(?:any\\s+)?${NUM}\\s+(consecutive\\s+)?months?\\b(?:[^.;]{0,30}?\\b${NUM}[- ]months?\\b)?`, 'i').exec(t);
  if (!k || !/\b(terminat\w*|exit|chronic|repeat\w*)\b/i.test(t)) return null;
  const count = (x) => WORD[String(x).toLowerCase()] || +x, need = count(k[2]), target = +k[1];
  const months = [...t.slice(k.index + k[0].length).matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{4})?\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*%/gi)].map((m) => ({ name: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), i: 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3, pct: +m[2] }));
  if (months.length < 2 || months.some((x, i) => i && x.i !== (months[i - 1].i + 1) % 12)) return null;   // a gap in the months is not read over
  const span = k[3] ? need : k[4] ? count(k[4]) : months.length; let best = [];
  for (let i = 0; i < months.length; i++) { const hit = months.slice(i, i + span).filter((x) => x.pct < target); if (hit.length > best.length) best = hit; }
  const hit = best.length >= need, names = best.map((x) => `${x.name} ${x.pct}%`).join(', ');
  return done([{ check: 'repeat breaches', met: !hit, breaches: best.length, needed: need, window_months: span, target_pct: target }], [], { period: `${months[0].name} to ${months.at(-1).name}`, sla_target_pct: target,
    lead: `${hit ? 'TRIGGERED: yes' : 'NOT TRIGGERED: no'}, ${best.length} month${best.length === 1 ? '' : 's'} fell below ${target}%${names ? ` (${names})` : ''} ${k[3] ? 'in a row' : `within ${span} months`}, and the right needs ${need}.` });
}

// "by T+1 17:00 UTC for transactions captured before 22:00 UTC on day T", with the capture and settlement times stated
export function cutoffCase(t) {
  const rule = /\bT\s*\+\s*(\d)\s*(?:at\s+|by\s+)?(\d{1,2}):(\d{2})\s*(?:UTC|GMT|Z)\b/i.exec(t); if (!rule || /\b(?:business|working|banking) days?\b/i.test(t)) return null;
  const cut = /\bcaptured before (\d{1,2}):(\d{2})\s*(?:UTC|GMT|Z)\b/i.exec(t), ZONE = { UTC: 0, GMT: 0, Z: 0, EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, PST: -480, PDT: -420, CET: 60, CEST: 120, BST: 60, AEST: 600, AEDT: 660 };
  const at = (words) => { const m = new RegExp(`\\b(?:${words})\\b[^.;]{0,20}?(\\d{4}-\\d{2}-\\d{2})[ T](\\d{1,2}):(\\d{2})\\s*([A-Z]{1,4})?\\s*(?:\\(?UTC\\s*([+-]\\d{1,2})(?::(\\d{2}))?\\)?)?`).exec(t); if (!m) return null; const off = m[5] ? (+m[5]) * 60 + Math.sign(+m[5]) * +(m[6] || 0) : ZONE[m[4]]; return off == null ? null : Date.parse(`${m[1]}T${m[2].padStart(2, '0')}:${m[3]}:00Z`) - off * 60000; };
  const start = at('captured|submitted|received'), end = at('settled|paid|disbursed|completed'); if (start == null || end == null || end < start) return null;
  const day = Date.parse(`${new Date(start).toISOString().slice(0, 10)}T00:00:00Z`), late = cut && start >= day + (+cut[1] * 60 + +cut[2]) * 60000;
  const due = day + (+rule[1] + (late ? 1 : 0)) * 86400000 + (+rule[2] * 60 + +rule[3]) * 60000, f = (x) => `${new Date(x).toISOString().slice(0, 16).replace('T', ' ')} UTC`, met = end <= due;
  return done([{ check: 'deadline', met, due: f(due), done: f(end) }], [`it was due by ${f(due)} and was settled at ${f(end)}, ${met ? `${say((due - end) / 60000)} early` : `${say((end - due) / 60000)} late`}`]);
}

// "Site A: 230 orders, 43 late. Site B: 950 orders, 7 late. Target 92%", "4, 990 and 6 attempts respectively, with 0, 5 and 0
// failures", "2400 calls came in, 85 were such quick hang-ups, 174 waited too long": the share is counted, then compared
const THING = '(?:tickets?|calls?|requests?|orders?|cases?|deliveries|messages?|emails?|jobs?|events?|shipments?|incidents?|enquiries|inquiries|checks?|attempts?|transactions?|parcels?|claims?)';
const BAD = '(?:late|failed|failures?|missed|breached|overdue|errors?|slow|rejected|unsuccessful|over the limit|(?:arrived|came|were|was|waited|took|ran)\\s+(?:too long|late|over|slow|missed|failed|longer))';
export function countedShareCase(t) {
  const pcts = [...new Set((t.match(/\d{1,3}(?:\.\d+)?(?=\s*%)/g) || []).map(Number))]; if (pcts.length !== 1) return null;
  if (/\b(?:each|every|per|either)\s+(?:site|route|region|team|depot|location|warehouse|store)\b/i.test(t) || /\b(?:partial(?:ly)?|half|weighted|unknown|disputed)\b/i.test(t)) return null;
  const target = pcts[0], skip = /\b(?:ignor\w*|exclud\w*|not count\w*|don't count|do not count|disregard\w*|leav\w* out|left out)\b/i.test(t);
  let total = null, bad = null, out = 0, m; const N = '(\\d[\\d,]*)';
  const groups = [...t.matchAll(new RegExp(`\\b${N}\\s+${THING}\\s*,\\s*(?:of which\\s+|with\\s+)?${N}\\s+${BAD}\\b`, 'gi'))];
  // "80 P3 cases, 76 resolved within 24 hours": the ones that met it are given instead of the late ones
  const good = [...t.matchAll(new RegExp(`\\b${N}\\s+(?:P\\d\\s+|priority[- ]\\w+\\s+|sev(?:erity)?[- ]?\\d\\s+|\\w+\\s+)?${THING}\\s*(?:were\\s+\\w+\\s*)?[,:;(-]\\s*(?:of which\\s+|with\\s+|and\\s+)?${N}\\s+(?:of (?:them|which|these)\\s+)?(?:were\\s+|was\\s+)?(?:(?:resolved|answered|closed|delivered|fixed|completed|handled|responded to|acknowledged)\\s+(?:within|in time|on time|inside|under)|on time|in time|within\\b|met\\b)`, 'gi'))];
  const list = '(\\d[\\d,]*(?:\\s*,\\s*(?:and\\s+)?\\d+)*(?:\\s*,?\\s+and\\s+\\d+))';
  if (groups.length && !skip) { total = groups.reduce((a, g) => a + n(g[1]), 0); bad = groups.reduce((a, g) => a + n(g[2]), 0); if (groups.some((g) => n(g[2]) > n(g[1]))) return null; }
  else if (good.length && !skip) { if (good.some((g) => n(g[2]) > n(g[1]))) return null; total = good.reduce((a, g) => a + n(g[1]), 0); bad = total - good.reduce((a, g) => a + n(g[2]), 0); }
  else if (!skip && (m = new RegExp(`\\b${list}\\s+${THING}(?:\\s+respectively)?\\s*,?\\s+(?:and|with)\\s+${list}\\s+(?:failures?|failed|errors?|late|missed)\\b`, 'i').exec(t))) {
    const a = m[1].match(/\d+/g).map(Number), b = m[2].match(/\d+/g).map(Number); if (a.length !== b.length || b.some((x, i) => x > a[i])) return null;
    total = a.reduce((x, y) => x + y, 0); bad = b.reduce((x, y) => x + y, 0);
  } else {
    m = new RegExp(`\\b${N}\\s+${THING}\\s+(?:came in|were received|arrived|were handled|were logged|in total|were raised)\\b|\\b(?:received|handled|took|logged|had|processed)\\s+${N}\\s+${THING}\\b`, 'i').exec(t); if (!m) return null;
    total = n(m[1] ?? m[2]); const rest = t.replace(m[0], ' ');
    if (skip) { const e = new RegExp(`\\b${N}\\s+(?:${THING}\\s+)?(?:(?:of (?:them|these)\\s+)?were\\s+(?:such\\b|excluded|exempt|abandoned|quick|hang)|(?:such\\s+|quick\\s+)*hang-?ups?|abandoned|excluded|exempt)`, 'i').exec(rest); if (!e) return null; out = n(e[1]); }
    const b = new RegExp(`\\b${N}\\s+(?:${THING}\\s+|of them\\s+)?${BAD}\\b`, 'i').exec(rest), g = new RegExp(`\\bwithin\\s+\\d+(?:\\.\\d+)?\\s*${UNIT}\\s+(?:on|for)\\s+${N}\\s+(?:of (?:them|the)\\s+)?${THING}\\b|\\b${N}\\s+(?:${THING}\\s+|of them\\s+)?(?:were\\s+)?(?:on time|met (?:it|the (?:limit|target))|succeeded|(?:were\\s+)?(?:answered|resolved|delivered|closed)\\s+(?:within|on time|in time))\\b`, 'i').exec(rest);
    if (!b && !g) return null;
    bad = b ? n(b[1]) : total - out - n(g[2] ?? g[3]);
    if (b && g && n(g[2] ?? g[3]) + bad !== total - out) return null;
  }
  const base = total - out; if (!(base > 0) || bad < 0 || bad > base) return null;
  const share = r4((base - bad) / base * 100), met = share + 1e-9 >= target, up = /\b(?:uptime|availability)\b/i.test(t);
  return done([{ check: 'share', met, share_pct: share, target_pct: target }], [`${(base - bad).toLocaleString('en-US')} of ${base.toLocaleString('en-US')}${out ? ` counted (${total.toLocaleString('en-US')} less ${out.toLocaleString('en-US')} left out)` : ''} met the standard, which is ${share}% against a ${target}% target`], { uptime_pct: up ? share : null, sla_target_pct: target });
}

// "a 5% credit from 99.0% up to but not including 99.5%, and a 20% credit below 99.0%": the credit the uptime earns
export function creditTier(question, uptime) {
  const t = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' '); if (uptime == null || !/\bcredit/i.test(t)) return null;
  const P = '(\\d{1,3}(?:\\.\\d+)?)\\s*%', tiers = [];
  for (const m of t.matchAll(new RegExp(`${P}\\s+(?:service\\s+)?credits?\\s+(?:from|between|for|if|when|at)\\s+[^,;%\\d]{0,30}${P}\\s+(?:up\\s+)?(?:to|and|but)\\b[^,;%\\d]{0,40}${P}`, 'gi'))) tiers.push({ credit: +m[1], lo: Math.min(+m[2], +m[3]), hi: Math.max(+m[2], +m[3]) });
  for (const m of t.matchAll(new RegExp(`${P}\\s+(?:service\\s+)?credits?\\s+[^,;%\\d]{0,30}?\\b(?:below|under|less than)\\s+${P}`, 'gi'))) tiers.push({ credit: +m[1], lo: -1, hi: +m[2] });
  if (!tiers.length) return null;
  const hit = tiers.filter((x) => uptime >= x.lo && uptime < x.hi).sort((a, b) => a.hi - b.hi)[0];
  if (hit) return { credit_pct: hit.credit, say: `The ${hit.credit}% credit applies (uptime ${hit.lo < 0 ? `below ${hit.hi}%` : `from ${hit.lo}% to under ${hit.hi}%`}).` };
  return uptime >= Math.max(...tiers.map((x) => x.hi)) ? { credit_pct: 0, say: 'No credit applies.' } : null;
}

// two dated clock readings: "created on 9 September 2026 at 21:15 UTC and resolved on 11 September 2026 at 02:40 UTC", with
// the waits that do not count given as clock ranges or as a length of time
export function elapsedCase(t) {
  if (/\b(?:business|working|office|support)[- ](?:hours?|days?)\b|\bweekdays?\b|\bweekends?\b[^.;]{0,30}\b(?:not count|excluded|do not|don't|off)\b|\bnext (?:business )?day\b/i.test(t)) return null;
  const M = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), MO = `(?:${M.join('|')})[a-z]*\\.?`, DAY = `\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MO}(?:,?\\s+\\d{4})?|${MO}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?`, Z = '(?:\\s*(UTC|GMT|Z|[A-Z]{3,4})\\b)?';
  const year = (/\b(20\d{2})\b/.exec(t) || [])[1];
  const date = (s) => { let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]); const y = (/\b(20\d{2})\b/.exec(s) || [])[1] || year, d = /\b(\d{1,2})(?!\d)/.exec(s), mo = M.indexOf((new RegExp(`\\b(${M.join('|')})`, 'i').exec(s) || [])[1]?.toLowerCase()); return y && d && mo >= 0 ? Date.UTC(+y, mo, +d[1]) : null; };
  const zones = new Set(), at = (words) => {
    const a = new RegExp(`\\b(?:${words})\\b(?:\\s+(?:on|at))?\\s*:?\\s*(${DAY})[\\sT,]*(?:at\\s+)?(\\d{1,2}):(\\d{2})(?::\\d{2})?${Z}`, 'i').exec(t), b = a ? null : new RegExp(`\\b(?:${words})\\b(?:\\s+at)?\\s*:?\\s*(\\d{1,2}):(\\d{2})${Z}\\s+on\\s+(${DAY})`, 'i').exec(t), m = a ? [a[1], a[2], a[3], a[4]] : b ? [b[4], b[1], b[2], b[3]] : null; if (!m) return null;
    zones.add(/^(?:UTC|GMT|Z)?$/i.test(m[3] || '') ? 'UTC' : m[3]); const d = date(m[0]); return d == null ? null : d + (+m[1] * 60 + +m[2]) * 6e4;
  };
  const from = at('created|opened|raised|reported|logged|submitted|started|began'), to = at('resolved|restored|closed|fixed|completed'); if (from == null || to == null || to <= from || zones.size > 1) return null;
  const lims = [...new Set([...t.matchAll(new RegExp(`\\b(?:within|in under|under|no more than|at most|limit (?:is|of)|target (?:is|of))\\s+(\\d+(?:\\.\\d+)?)\\s*-?\\s*${UNIT}\\b`, 'gi'))].map((m) => toMin(m[1], m[2])))]; if (lims.length !== 1) return null;
  const WAIT = /\b(?:wait\w*|paus\w*|on hold|pending|stopp\w*)\b/i, talks = WAIT.test(t); let off = 0; const parts = [];
  if (talks) {
    const free = /\b(?:does not|do not|doesn't|don't|not)\s+count|\bexclud\w*|\bstops? the clock|\bclock (?:is |was )?(?:stops?|stopped|paus\w*)|\bexcept\b|\bnot counted\b|\bwait\w*\b[^.;]{0,30}\b(?:does|do) not\b/i.test(t), counts = /\bwait\w*\b[^.;]{0,40}\b(?:counts?|included)\b/i.test(t) && !free; if (!free && !counts) return null;
    if (free) {
      for (const s of t.split(/(?<=[.;?!])\s+(?=[A-Z])/)) { if (!WAIT.test(s)) continue;
        for (const m of s.matchAll(new RegExp(`(\\d{1,2}):(\\d{2})\\s*(?:UTC|GMT)?\\s*(?:to|until|and|-|–)\\s*(\\d{1,2}):(\\d{2})\\s*(?:UTC|GMT)?(?:\\s*(?:on|,)\\s*(${DAY}))?`, 'gi'))) {
          let d = m[5] ? date(m[5]) : null; if (d == null) { const one = new Date(from).toISOString().slice(0, 10) === new Date(to).toISOString().slice(0, 10); if (!one) return null; d = Date.parse(new Date(from).toISOString().slice(0, 10)); }
          const a = d + (+m[1] * 60 + +m[2]) * 6e4; let b = d + (+m[3] * 60 + +m[4]) * 6e4; if (b < a) b += 864e5; const len = (Math.min(b, to) - Math.max(a, from)) / 6e4; if (len > 0) parts.push(len); }
        if (!parts.length) for (const m of s.matchAll(new RegExp(`\\bfor\\s+(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\b`, 'gi'))) parts.push(toMin(m[1], m[2])); }
      if (!parts.length) return null; off = parts.reduce((a, b) => a + b, 0);
    }
  }
  const all = (to - from) / 6e4, took = all - off, met = took <= lims[0]; if (took < 0) return null;
  return done([{ check: 'time', met, actual_minutes: took, limit_minutes: lims[0] }], [`it took ${say(took)}${off ? ` (${say(all)} from start to finish, less ${say(off)} of waiting that does not count)` : ''} against a limit of ${say(lims[0])}, ${met ? `${say(lims[0] - took)} to spare` : `${say(took - lims[0])} over`}`]);
}

// "95th-percentile response under 300 ms, nearest-rank method. 20 sampled requests, in ms: 120, 135, ..."
export function percentileCase(t) {
  const p = /\b(\d{2}(?:\.\d+)?)(?:th|st|nd|rd)?[- ]percentile\b|\bp(\d{2}(?:\.\d+)?)\b/i.exec(t), lim = /\b(under|below|less than|within|at most|no more than|max(?:imum)?(?: of)?|<=?|≤)\s*(\d[\d,]*(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/i.exec(t), list = /(?:\bin\s+|\()(ms|milliseconds?|s|seconds?)\)?\s*:\s*((?:\d+(?:\.\d+)?\s*,\s*(?:and\s+)?){4,}\d+(?:\.\d+)?)/i.exec(t);
  if (!p || !lim || !list || /\b(?:interpolat\w*|exclud\w*|ignor\w*|discard\w*|outliers?)\b/i.test(t)) return null;
  const ms = (v, u) => n(v) * (/^m/i.test(u) ? 1 : 1000), all = list[2].match(/\d+(?:\.\d+)?/g).map((x) => ms(x, list[1])).sort((a, b) => a - b), said = /\b(\d+)\s+(?:[a-z]+\s+){0,2}(?:requests?|samples?|calls?|readings?|measurements?)\b/i.exec(t); if (said && +said[1] !== all.length) return null;
  const q = +(p[1] ?? p[2]), rank = Math.ceil(q / 100 * all.length - 1e-9), v = all[rank - 1], limit = ms(lim[2], lim[3]), met = /most|more|max|=|≤|within/i.test(lim[1]) ? v <= limit : v < limit, over = all.filter((x) => x > limit).length;
  return done([{ check: 'latency', met, actual: v, limit, percentile: q }], [`the ${q}th percentile is ${v} ms (nearest rank: number ${rank} of ${all.length} in order) against a limit of ${limit} ms, ${met ? 'met' : `missed by ${r4(v - limit)} ms`}; ${over} of ${all.length} ${over === 1 ? 'was' : 'were'} over the limit`]);
}

// "handled 360 tickets. First replies came late on 7, and another 13 were closed without any reply. Late and unanswered both miss"
export function unansweredCase(t) {
  const total = new RegExp(`\\b(?:handled|received|took|logged|had|processed)\\s+(\\d[\\d,]*)\\s+${THING}\\b`, 'i').exec(t) || new RegExp(`(?:^|[.:;,]\\s*|\\bof\\s+|\\bwere\\s+)(\\d[\\d,]*)\\s+(?:support\\s+|customer\\s+|service\\s+|help\\s?desk\\s+)?${THING}\\b(?!\\s+(?:were|was|got|had|went|never|not|came|answered|left)\\b)`, 'i').exec(t), late = /\blate\s+(?:on|for|in)\s+(\d[\d,]*)\b|\b(\d[\d,]*)\s+(?:\w+\s+)?(?:were|was|came|got a)\s+(?:answered\s+)?late\b|\b(\d[\d,]*)\s+(?:(?:were|was)\s+)?(?:answered|replied\s+to|resolved)\s+late\b/i.exec(t), none = /\b(\d[\d,]*)\s+(?:\w+\s+)?(?:were\s+|was\s+|got\s+|had\s+)?(?:closed\s+|left\s+)?(?:without|with no|no)\s+(?:any\s+|an?\s+)?(?:first\s+)?(?:repl(?:y|ies)|responses?|answers?)\b|\b(\d[\d,]*)\s+(?:(?:were|was|went|left)\s+)?(?:never\s+(?:answered|replied\s+to)|not\s+answered(?:\s+at\s+all)?|unanswered)\b/i.exec(t), said = /\bunanswered\b[^.;]{0,40}\b(?:miss|fail|breach|count)\w*\b/i.test(t);
  if (!total || !late || !none || !(said || /\b(?:on|in) time\b|\bwithin\b/i.test(t)) || /\bunanswered\b[^.;]{0,30}\b(?:do|does|are|is) not\b/i.test(t)) return null;
  const pcts = [...new Set((t.match(/\d{1,3}(?:\.\d+)?(?=\s*%)/g) || []).map(Number))]; if (pcts.length !== 1) return null;
  const all = n(total[1]), a = n(late[1] ?? late[2] ?? late[3]), b = n(none[1] ?? none[2]), ok = all - a - b; if (ok < 0) return null; const share = r4(ok / all * 100), met = ok / all * 100 + 1e-9 >= pcts[0];
  return done([{ check: 'share', met, share_pct: share, target_pct: pcts[0] }], [`${ok} of ${all} were answered on time (${all} less ${a} late and ${b} never answered), which is ${share}% against a ${pcts[0]}% target${said ? '' : '. A ticket nobody answered was not answered on time, so it is counted as missed'}`], { sla_target_pct: pcts[0] });
}

// a bot's receipt is not a reply: the clock runs from opening to the first person
export function humanReplyCase(t) {
  if (!/\b(?:automat(?:ed|ic)|auto-?(?:reply|response)|bot)\b/i.test(t) || /\b(?:automated|automatic|auto-?repl\w*|bot)\b[^.;]{0,50}\bcounts?\b/i.test(t) || /\b(?:business|working) hours?\b/i.test(t)) return null;
  const T = '(?:(\\d{4}-\\d{2}-\\d{2})[T ])?(\\d{1,2}):(\\d{2})\\s*(?:Z|UTC|GMT)?', at = (w) => new RegExp(`\\b${w}\\b[^.;]{0,50}?${T}`, 'i').exec(t), open = at('(?:opened|raised|created|logged)'), man = at('(?:human|engineer|agent|person)'), lim = new RegExp(`(\\d+)\\s*-?\\s*${UNIT}\\s+(?:first[- ])?(?:response|reply)\\b|\\b(?:first[- ])?(?:response|reply)\\b[^.;]{0,60}?\\b(?:within|in|under|of|is|:)\\s*(\\d+)\\s*-?\\s*${UNIT}\\b`, 'i').exec(t); if (!open || !man || !lim) return null;
  const m = (x) => (x[1] ? Date.parse(x[1]) / 6e4 : 0) + +x[2] * 60 + +x[3]; let took = m(man) - m(open); if (open[1] && man[1]) { if (took < 0) return null; } else took = (+man[2] * 60 + +man[3] - +open[2] * 60 - +open[3] + 1440) % 1440;
  const limit = lim[1] ? toMin(lim[1], lim[2]) : toMin(lim[3], lim[4]), met = took <= limit;
  return done([{ check: 'response', met, actual_minutes: took, limit_minutes: limit }], [`the first reply by a person came after ${say(took)} against a limit of ${say(limit)}, ${met ? 'met' : `missed by ${say(took - limit)}`}. The automated receipt is not counted as a response, because it starts no work; only a contract that says so would count it`]);
}

// two servers that share the load: the service is down only while both are, or whenever either is
export function pairCase(t) {
  const only = /\b(?:down|offline|unavailable|out|an outage)\s+only\s+(?:while|when|if|during)\b[^.;]{0,40}\b(?:both|all|together|same time)\b|\bonly\b[^.;]{0,40}\bboth\b[^.;]{0,40}\b(?:down|offline|unavailable)\b|\bup\s+(?:while|when|if|as long as)\b[^.;]{0,20}\b(?:either|at least one|any)\b/i.test(t), either = /\b(?:needs?|requires?|depends? on)\s+both\b|\bup\s+only\s+(?:while|when|if)\s+both\b|\bdown\s+(?:while|when|whenever|if)\s+either\b/i.test(t); if (only === either) return null;
  const both = new RegExp(`\\bboth\\b[^.;\\d]{0,60}(\\d+(?:\\.\\d+)?)\\s*(?:of\\s+(?:those|these|the)\\s+)?${UNIT}\\b`, 'i').exec(t), target = /(\d{2,3}(?:\.\d+)?)\s*%/.exec(t), p = readPeriod(t); if (!both || !target || !p) return null;
  let down = toMin(both[1], both[2]), how = `both were down together for ${say(down)}, and only that time counts`;
  if (either) { const own = [...t.replace(both[0], ' ').matchAll(new RegExp(`\\b(?:down|offline|unavailable|out)\\s+(?:for\\s+)?(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\b|\\b(?:server|node|site|link|host)\\s+[A-Z0-9]\\s+(?:for\\s+)?(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\b`, 'gi'))].map((m) => toMin(m[1] ?? m[3], m[2] ?? m[4])); if (own.length !== 2) return null; const lap = down; down = own[0] + own[1] - lap; how = `one or the other was down for ${say(own[0])} + ${say(own[1])} - ${say(lap)} shared = ${say(down)}`; }
  if (down < 0 || down > p.minutes) return null; const room = p.minutes * (1 - +target[1] / 100), up = r4((p.minutes - down) / p.minutes * 100), met = up >= +target[1];
  return done([{ check: 'uptime', met, uptime_pct: up, target_pct: +target[1], downtime_minutes: down, allowed_downtime_minutes: Math.round(room * 100) / 100, margin_minutes: Math.round((room - down) * 100) / 100 }], [`${how}, which is ${up}% uptime over ${/^\d+-day/.test(p.label) ? 'a ' : ''}${p.label} against a ${+target[1]}% target (${say(room)} of downtime allowed)`], { uptime_pct: up, sla_target_pct: +target[1], period: p.label });
}

export function slaCase(question) {
  const t = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6000);
  for (const f of [percentileCase, unansweredCase, humanReplyCase, repeatBreachCase, cutoffCase, pairCase, elapsedCase, listedTimesCase, shareWithinCase, clockCase, dailyCase, pausedCase, limitsCase, countedShareCase]) { const a = f(t); if (a) return a; }
  return null;
}
