// SLA questions whose measure is not a month's downtime: clock times of one incident, a target that holds for every
// single day, a ticket clock that pauses, and several limits at once (packet loss, latency, on-time share).
// Every figure is copied from the question or worked out here from figures that are. Anything else returns null.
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

export function slaCase(question) {
  const t = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6000);
  for (const f of [clockCase, dailyCase, pausedCase, limitsCase]) { const a = f(t); if (a) return a; }
  return null;
}
