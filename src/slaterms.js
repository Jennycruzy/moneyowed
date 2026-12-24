// SLA compliance from the figures a question states: the target, the downtime, the period, response and
// resolution limits. Every number in the answer is either copied from the question or worked out here in
// code from numbers that are. A fact the question does not give is named as missing, never filled in.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const UNIT_MIN = { d: 1440, h: 60, m: 1, s: 1 / 60 };
const unitKey = (u) => { const x = u.toLowerCase(); return x.startsWith('d') ? 'd' : x.startsWith('h') ? 'h' : x.startsWith('s') ? 's' : 'm'; };
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const num = (s) => Number(String(s).replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
const round = (x, n = 4) => Math.round(x * 10 ** n) / 10 ** n;
const fmt = (x) => { const r = round(x, 2); return Number.isInteger(r) ? r.toLocaleString('en-US') : r.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 }); };
export const mins = (m) => {
  if (m >= 1440 && Number.isInteger(m / 60)) return `${fmt(m / 60)} hours`;
  if (m >= 60) { const h = Math.floor(m / 60), r = round(m - h * 60, 2); return r ? `${h} h ${fmt(r)} min` : `${h} h`; }
  return `${fmt(m)} min`;
};
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

const U = '(days?|hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec|(?<=\\d)[dhms](?![a-z]))';
const DUR = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*-?\\s*(?:business\\s+|working\\s+|calendar\\s+|full\\s+)?${U}(?:\\s*(?:and|,)?\\s*(\\d+(?:\\.\\d+)?)\\s*${U})?(?:\\s*(?:and|,)?\\s*(\\d+(?:\\.\\d+)?)\\s*${U})?`, 'gi');
const PCT = /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b|per cent\b)/gi;

const CUE = {
  target: /\b(sla|slo|target|guarante\w*|commit\w*|promis\w*|requir\w*|threshold|at least|minimum|no less than|objective|agreed|contract\w*|must|shall)\b/i,
  measured: /\b(measured|actual\w*|achiev\w*|record\w*|deliver\w*|observed|report\w*|logged|came in|was|were|hit|reached|uptime of|availability of|stood at)\b/i,
  down: /\b(down|downtime|outages?|unavailab\w*|offline|interrupt\w*|disrupt\w*|unreachable|incident|fail\w*)\b/i,
  maint: /\b(maintenance|scheduled|planned)\b/i,
  excluded: /\b(exclud\w*|exempt\w*|not count\w*|does not count|do not count|carved?[- ]out|outside the sla|allowed)\b/i,
  time: /\b(respon\w*|resol\w*|acknowledg\w*|restor\w*|repl\w*|fix\w*|first reply|turnaround)\b/i,
  limit: /\b(within|under|less than|no more than|not more than|at most|maximum|max|limit|target|sla|slo|must|shall|requir\w*|commit\w*|guarante\w*|no later than|up to)\b/i,
  total: /\b(total\w*|combined|altogether|in all|sum\w*|cumulative|aggregate)\b/i,
};

// "12, 18 and 25 minutes" -> "12 minutes, 18 minutes and 25 minutes", so each outage is read on its own
const expandLists = (t) => t.replace(/((?:\d+(?:\.\d+)?\s*,\s*)+\d+(?:\.\d+)?\s*,?\s*(?:and|&)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:and|&)\s*\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|seconds?|secs?)\b/gi,
  (all, list, unit) => list.split(/\s*,\s*(?:and\s+)?|\s*,?\s*(?:and|&)\s*/).filter(Boolean).map((x) => `${x} ${unit}`).join(', '));

function sentences(text) {
  const out = []; const re = /[^.;?!\n]+(?:\.(?=\d)[^.;?!\n]*)*[.;?!]?/g; let m;
  while ((m = re.exec(text))) if (m[0].trim()) out.push({ s: m[0], at: m.index });
  return out;
}

// the period's length in minutes, read from the question text or the period field
export function readPeriod(text, now = new Date()) {
  const t = ` ${String(text || '').toLowerCase()} `; let m;
  if ((m = /(\d+)[- ]?day\s+(?:calendar\s+|billing\s+)?(month|period|window|cycle|quarter|week|span|term)/.exec(t))) return { minutes: +m[1] * 1440, label: `${m[1]}-day ${m[2]}`, quote: m[0].trim() };
  if ((m = /\b(?:last|past|previous|prior|trailing|rolling|over|across)\s+(?:the\s+|a\s+)?(?:last\s+|past\s+)?(\d+)[- ]?(day|hour|week|month)s?\b/.exec(t))) {
    const per = { day: 1440, hour: 60, week: 10080, month: 43200 }[m[2]];
    return { minutes: +m[1] * per, label: `${m[1]} ${m[2]}${+m[1] === 1 ? '' : 's'}`, ask: `last ${m[1]} ${m[2]}s`, quote: m[0].trim(), ...(m[2] === 'month' ? { assumed: 'each month taken as 30 days' } : {}) };
  }
  if ((m = new RegExp(`\\b(${MONTHS.join('|')})\\s+(?:of\\s+)?(\\d{4})\\b`).exec(t))) { const mi = MONTHS.indexOf(m[1]), d = daysIn(+m[2], mi); return { minutes: d * 1440, label: `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]} (${d} days)`, ask: `${m[2]}-${String(mi + 1).padStart(2, '0')}`, quote: m[0] }; }
  if ((m = /\b(\d{4})-(\d{2})\b(?!-\d)/.exec(t)) && +m[2] >= 1 && +m[2] <= 12) { const d = daysIn(+m[1], +m[2] - 1); return { minutes: d * 1440, label: `${m[0]} (${d} days)`, ask: m[0], quote: m[0] }; }
  if ((m = /\bq([1-4])[ ,-]*(\d{4})\b/.exec(t)) || (m = /\b(\d{4})[- ]?q([1-4])\b/.exec(t))) {
    const [q, y] = m[1].length === 4 ? [+m[2], +m[1]] : [+m[1], +m[2]]; const d = [0, 1, 2].reduce((a, i) => a + daysIn(y, (q - 1) * 3 + i), 0);
    return { minutes: d * 1440, label: `Q${q} ${y} (${d} days)`, ask: `${y}-Q${q}`, quote: m[0] };
  }
  if ((m = new RegExp(`\\b(?:in|during|for|over|throughout)\\s+(${MONTHS.join('|')})\\b`).exec(t))) { const mi = MONTHS.indexOf(m[1]), d = daysIn(2025, mi); return { minutes: d * 1440, label: `${m[1][0].toUpperCase()}${m[1].slice(1)} (${d} days)`, quote: m[0], ...(mi === 1 ? { assumed: 'February taken as 28 days (no year given)' } : {}) }; }
  if (/\b(?:last|past|previous)\s+(?:24 hours|day)\b|\b24[- ]hour\b|\bone day\b|\bdaily\b/.test(t)) return { minutes: 1440, label: '24 hours', ask: 'last 24 hours', quote: '24 hours' };
  if (/\b(?:a|one|the|last|past|previous|this|per)\s+week\b|\bweekly\b/.test(t)) return { minutes: 10080, label: '7 days', ask: 'last 7 days', quote: 'week' };
  if (/\b(?:a|one|the|last|past|previous|this|per|each|that|calendar|billing)\s+(?:calendar\s+|billing\s+)?month\b|\bmonthly\b/.test(t)) return { minutes: 43200, label: 'one month', ask: /\b(last|previous|prior|past)\s+(calendar\s+)?month\b/.test(t) ? 'last month' : null, quote: 'month', assumed: 'month taken as 30 days (its length is not stated)' };
  if (/\b(?:a|one|the|last|past|previous|this|per|each|that)\s+quarter\b|\bquarterly\b/.test(t)) return { minutes: 129600, label: 'one quarter', ask: /\b(last|previous|prior|past)\s+quarter\b/.test(t) ? 'last quarter' : null, quote: 'quarter', assumed: 'quarter taken as 90 days (its length is not stated)' };
  if (/\b(?:a|one|the|last|past|previous|this|per|each)\s+year\b|\bannual\w*|\byearly\b|\b12 months\b/.test(t)) return { minutes: 525600, label: 'one year', quote: 'year', assumed: 'year taken as 365 days' };
  return null;
}

function durations(sent) {
  const out = []; let m; DUR.lastIndex = 0;
  while ((m = DUR.exec(sent))) {
    let minutes = 0;
    for (let i = 1; i < 7; i += 2) if (m[i] != null && m[i + 1]) minutes += num(m[i]) * UNIT_MIN[unitKey(m[i + 1])];
    out.push({ minutes, quote: m[0].trim(), at: m.index, end: m.index + m[0].length });
  }
  // clock ranges on one day: "from 02:00 to 03:30"
  const cr = /\b(?:from|between)\s+(\d{1,2}):(\d{2})\s*(?:utc|gmt)?\s*(?:to|and|until|-|–)\s*(\d{1,2}):(\d{2})/gi;
  while ((m = cr.exec(sent))) { let d = (+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2]); if (d < 0) d += 1440; out.push({ minutes: d, quote: m[0].trim(), at: m.index, end: m.index + m[0].length, clock: true }); }
  return out;
}

const near = (s, at, end, re, before = 70, after = 45) => re.test(s.slice(Math.max(0, at - before), at)) || re.test(s.slice(end, end + after));

export function readQuestion(question, hints = {}, now = new Date()) {
  const raw = [question, hints.service, hints.period].filter((x) => x && String(x).trim()).join('. ');
  const text = expandLists(String(raw).replace(/\s+/g, ' ').trim()).slice(0, 8000);
  const facts = { targets: [], measured: [], down: [], maint: [], timeLimits: [], timeActuals: [], shares: [], latency: [], notes: [] };

  for (const { s } of sentences(text)) {
    // "95% of tickets within 1 hour": a share target, with "182 of 200" as the measured share
    let m; const shareRe = /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(?:all\s+|the\s+)?(?:p\d\s+|priority\s+\w+\s+|critical\s+|severity\s+\w+\s+)?(tickets?|requests?|incidents?|calls?|cases?|orders?|deliveries|responses?|transactions?|jobs?)/gi;
    const shareSpans = [];
    while ((m = shareRe.exec(s))) { facts.shares.push({ kind: 'target', pct: +m[1], what: m[2], quote: m[0] }); shareSpans.push([m.index, m.index + m[0].length]); }
    const ofRe = /(\d[\d,]*)\s+(?:out\s+)?of\s+(?:the\s+)?(\d[\d,]*)\b(?!\s*%)/gi;
    while ((m = ofRe.exec(s))) { const a = num(m[1]), b = num(m[2]); if (b > 0 && a <= b) facts.shares.push({ kind: 'actual', met: a, total: b, quote: m[0] }); }

    PCT.lastIndex = 0;
    while ((m = PCT.exec(s))) {
      if (shareSpans.some(([a, b]) => m.index >= a && m.index < b)) continue;
      const v = +m[1], end = m.index + m[0].length;
      if (v > 100) continue;
      const tail = s.slice(end, end + 30), head = s.slice(Math.max(0, m.index - 60), m.index);
      if (/^\s*(?:service\s+)?credit|^\s*(?:of\s+(?:the\s+)?(?:monthly\s+)?fee)|^\s*discount|^\s*refund/i.test(tail)) continue;      // a credit, not an uptime figure
      const tScore = (CUE.target.test(head) ? 2 : 0) + (/^\s*(?:uptime|availability)?\s*(?:sla|slo|target|guarantee|commitment|objective)/i.test(tail) ? 3 : 0) + (/\b(?:below|under|less than|falls? below|drops? below)\s*$/i.test(head) ? 2 : 0);
      const mScore = (CUE.measured.test(head.slice(-40)) ? 2 : 0) + (/^\s*(?:uptime|availability)\s+(?:was|in|for|during|over)\b/i.test(tail) ? 1 : 0);
      (tScore > mScore ? facts.targets : facts.measured).push({ pct: v, quote: s.slice(Math.max(0, m.index - 25), end + 12).trim(), tScore, mScore, tie: tScore === mScore });
    }

    const lat = /(\d[\d,]*(?:\.\d+)?)\s*(ms|milliseconds?)\b/gi;
    while ((m = lat.exec(s))) facts.latency.push({ ms: num(m[1]), limit: near(s, m.index, m.index + m[0].length, CUE.limit, 50, 0) && !near(s, m.index, m.index, /\b(measured|actual|observed|was|averaged?|recorded|came in at)\s*(?:at\s*)?$/i, 25, 0), quote: s.slice(Math.max(0, m.index - 30), m.index + m[0].length).trim() });

    const isTime = CUE.time.test(s);
    for (const d of durations(s)) {
      const before = s.slice(Math.max(0, d.at - 70), d.at), after = s.slice(d.end, d.end + 45);
      if (/^[- ]?(?:day|hour)?\s*(?:calendar\s+|billing\s+)?(month|period|window|cycle|quarter|week|span|term)\b/i.test(after) || /\b(?:over|during|across|per|every|each|in|last|past|previous|trailing|rolling)\s+(?:a\s+|the\s+|any\s+)?(?:last\s+|past\s+)?$/i.test(before) && !CUE.down.test(before.slice(-30)) && !isTime) continue; // the period, read by readPeriod
      const maint = CUE.maint.test(before.slice(-45)) || /^\s*(?:of\s+|was\s+|were\s+|for\s+)?(?:\w+\s+){0,2}(?:scheduled|planned)?\s*maintenance/i.test(after);
      if (maint) { facts.maint.push({ ...d, excluded: CUE.excluded.test(s), inside: /\b(of which|including|included|includes)\b/i.test(before) }); continue; }
      if (isTime && !d.clock && !(/\b(down|downtime|outages?|unavailab\w*|offline)\b/i.test(before.slice(-35)) || /^\s*(?:of\s+)?(?:downtime|outage)/i.test(after))) {
        const named = /^\s*-?\s*(?:\w+\s+){0,3}(sla|slo|target|limit|commitment|window|guarantee)\b/i.test(after);
        const lim = named || (CUE.limit.test(before.slice(-40)) && !/\b(took|after|in|was|were|at)\s*$/i.test(before.slice(-8).replace(CUE.limit, '')));
        (lim ? facts.timeLimits : facts.timeActuals).push(d); continue;
      }
      if (CUE.down.test(s)) facts.down.push({ ...d, total: CUE.total.test(before.slice(-30)) || CUE.total.test(after.slice(0, 25)) });
    }
    const noOut = /\b(no|zero|without any)\s+(?:recorded\s+|unplanned\s+|unscheduled\s+)?(downtime|outages?|incidents?)\b/i.exec(s);
    if (noOut) facts.down.push({ minutes: 0, quote: noOut[0], at: 0, end: 0, total: true });
  }
  // one percentage and nothing says which it is: beside a downtime figure it is the target
  const period = readPeriod(text, now);
  return { text, facts, period };
}

// the service a question opens with ("Webhook Gateway had ...", "The payments API has ..."), or null
function nameIn(question) {
  const m = /^(?:(?:[Tt]he|[Oo]ur|[Mm]y|[Aa]n?)\s+)?((?:[A-Z][\w&.'-]*|[a-z]+)(?:\s+(?:[A-Z][\w&.'-]*|[a-z]+)){0,3}?)\s*(?:\s(?:had|has|have|recorded|reported|promises|guarantees|experienced|delivered|logged|suffered|achieved|was|were|is)\b|:)/.exec(question);
  if (!m || !/[A-Za-z]{3}/.test(m[1]) || /\b(sla|slo|contract|agreement|terms)$|^service$/i.test(m[1]) || /^(target|sla|slo|support sla|question|note|did|does|is|was|what|how|if|when|during|in|last)\b/i.test(m[1])) return null;
  return m[1].trim();
}

export function answerTerms(q = {}, { now = new Date() } = {}) {
  const question = String(q.question || q.query || q.prompt || q.q || '').trim();
  const { text, facts, period } = readQuestion(question, { service: q.service, period: q.period }, now);
  const checks = [], missing = [], assumptions = [], working = [];
  const service = String(q.service || '').trim().slice(0, 200) || nameIn(question);

  // ---- uptime
  let targets = [...facts.targets], measured = [...facts.measured];
  const downs = facts.down, hasDown = downs.length > 0;
  if (!targets.length && measured.length >= 2) { const hi = [...measured].sort((a, b) => b.tScore - a.tScore || 0)[0]; if (hi.tScore > 0) { targets = [hi]; measured = measured.filter((x) => x !== hi); } }
  if (!targets.length && measured.length === 1 && (hasDown || measured[0].tie)) { targets = measured; measured = []; }
  if (!targets.length && measured.length === 2 && measured[0].mScore !== measured[1].mScore) { const lo = measured[0].mScore < measured[1].mScore ? measured[0] : measured[1]; targets = [lo]; measured = measured.filter((x) => x !== lo); }
  if (!targets.length && measured.length === 2) { missing.push('which of the two percentages is the SLA target and which is the measured uptime'); }
  const target = targets.length ? targets.sort((a, b) => b.tScore - a.tScore)[0] : null;
  const stated = measured.find((x) => x.pct >= 0) || null;
  let uptime = null, downMin = null;
  if (hasDown) {
    const tot = downs.filter((d) => d.total);
    downMin = tot.length ? Math.max(...tot.map((d) => d.minutes)) : downs.reduce((a, d) => a + d.minutes, 0);
    working.push(tot.length ? `Downtime stated in total: ${mins(downMin)}.` : downs.length > 1 ? `Downtime: ${downs.map((d) => mins(d.minutes)).join(' + ')} = ${mins(downMin)}.` : `Downtime stated: ${mins(downMin)}.`);
    const inside = facts.maint.filter((x) => x.excluded && x.inside).reduce((a, x) => a + x.minutes, 0);
    if (inside > 0 && inside <= downMin) { downMin -= inside; working.push(`Less ${mins(inside)} of excluded maintenance: ${mins(downMin)} counted.`); }
    const apart = facts.maint.filter((x) => !x.inside);
    if (apart.length) working.push(`Maintenance of ${apart.map((x) => mins(x.minutes)).join(' + ')} is ${apart.every((x) => x.excluded) ? 'excluded by the terms and not counted' : 'not counted as an outage; the question does not say the terms count it'}.`);
  }
  if (target || stated || hasDown) {
    if (!target) missing.push('the SLA uptime target (a percentage)');
    if (hasDown && !period) missing.push('the length of the period (for example a 30-day month)');
    if (hasDown && period) {
      if (period.assumed) assumptions.push(period.assumed);
      if (downMin > period.minutes) missing.push(`consistent figures (${mins(downMin)} of downtime is longer than the ${period.label})`);
      else {
        uptime = (period.minutes - downMin) / period.minutes * 100;
        working.push(`Period: ${period.label} = ${fmt(period.minutes)} minutes. Uptime = (${fmt(period.minutes)} - ${fmt(downMin)}) / ${fmt(period.minutes)} = ${round(uptime)}%.`);
        if (stated && Math.abs(stated.pct - uptime) > 0.01) assumptions.push(`the question also states ${stated.pct}% uptime, which does not match the downtime given; the downtime figure is used`);
      }
    } else if (stated) { uptime = stated.pct; working.push(`Measured uptime stated: ${stated.pct}%.`); }
    else if (!hasDown && target) missing.push('the measured uptime, or the minutes of downtime in the period');
    if (uptime != null && target) {
      const ok = uptime + 1e-9 >= target.pct;
      const c = { check: 'uptime', met: ok, uptime_pct: round(uptime), target_pct: target.pct };
      if (period) { c.allowed_downtime_minutes = round(period.minutes * (1 - target.pct / 100), 2); if (downMin == null) downMin = round(period.minutes * (1 - uptime / 100), 2); c.downtime_minutes = round(downMin, 2); c.margin_minutes = round(c.allowed_downtime_minutes - downMin, 2); working.push(`A ${target.pct}% target allows ${mins(c.allowed_downtime_minutes)} of downtime in the period; ${mins(downMin)} ${ok ? 'is within it' : `is ${mins(Math.abs(c.margin_minutes))} over`}.`); }
      checks.push(c);
    }
  }

  // ---- response and resolution times
  if (facts.timeLimits.length || (facts.timeActuals.length && CUE.time.test(text))) {
    const lim = facts.timeLimits, act = facts.timeActuals;
    if (lim.length === 1 && act.length >= 1) {
      const worst = Math.max(...act.map((a) => a.minutes)); const ok = worst <= lim[0].minutes + 1e-9;
      checks.push({ check: 'time', met: ok, limit_minutes: round(lim[0].minutes, 2), actual_minutes: round(worst, 2) });
      working.push(`Time limit ${mins(lim[0].minutes)}; ${act.length > 1 ? 'longest ' : ''}actual ${mins(worst)}: ${ok ? 'within the limit' : `${mins(worst - lim[0].minutes)} late`}.`);
    } else if (lim.length === act.length && lim.length > 1) {
      lim.forEach((l, i) => { const ok = act[i].minutes <= l.minutes + 1e-9; checks.push({ check: 'time', met: ok, limit_minutes: round(l.minutes, 2), actual_minutes: round(act[i].minutes, 2) }); working.push(`Time limit ${mins(l.minutes)}; actual ${mins(act[i].minutes)}: ${ok ? 'within the limit' : `${mins(act[i].minutes - l.minutes)} late`}.`); });
    } else if (lim.length && !act.length && !facts.shares.some((x) => x.kind === 'actual')) missing.push('the actual response or resolution time');
    else if (!lim.length) missing.push('the response or resolution time limit');
    else if (lim.length > 1) missing.push('which actual time belongs to which limit');
  }

  // ---- shares: "95% of tickets within 1 hour" against "182 of 200"
  const st = facts.shares.find((x) => x.kind === 'target'), sa = facts.shares.find((x) => x.kind === 'actual');
  if (st && sa) { const share = sa.met / sa.total * 100, ok = share + 1e-9 >= st.pct; checks.push({ check: 'share', met: ok, share_pct: round(share), target_pct: st.pct }); working.push(`${fmt(sa.met)} of ${fmt(sa.total)} = ${round(share, 2)}% against a ${st.pct}% target: ${ok ? 'met' : 'missed'}.`); }
  else if (st && !sa && !checks.some((c) => c.check === 'time')) { const m2 = measured.find((x) => x !== target); if (m2 && !checks.some((c) => c.check === 'uptime')) { const ok = m2.pct + 1e-9 >= st.pct; checks.push({ check: 'share', met: ok, share_pct: m2.pct, target_pct: st.pct }); working.push(`${m2.pct}% achieved against a ${st.pct}% target: ${ok ? 'met' : 'missed'}.`); } else missing.push(`how many ${st.what} met the limit, out of how many`); }

  // ---- latency
  const ll = facts.latency.filter((x) => x.limit), la = facts.latency.filter((x) => !x.limit);
  if (ll.length === 1 && la.length >= 1) { const worst = Math.max(...la.map((x) => x.ms)), ok = worst <= ll[0].ms; checks.push({ check: 'latency', met: ok, limit_ms: ll[0].ms, actual_ms: worst }); working.push(`Latency limit ${fmt(ll[0].ms)} ms; measured ${fmt(worst)} ms: ${ok ? 'within the limit' : `${fmt(worst - ll[0].ms)} ms over`}.`); }
  else if (ll.length && !la.length) missing.push('the measured latency');

  const decided = checks.length > 0 && !(missing.length && !checks.length);
  const compliant = decided ? checks.every((c) => c.met) : null;
  const up = checks.find((c) => c.check === 'uptime');
  const name = service || 'The service';
  const failed = checks.filter((c) => !c.met).length;
  const over = period ? ` over ${/^\d+-day/.test(period.label) ? 'a ' : ''}${period.label}` : '';
  const an = (x) => (/^(8|11\b|18\b)/.test(String(x)) ? 'an' : 'a');
  const phrase = (c) => (c.check === 'time' ? `took ${mins(c.actual_minutes)} against ${an(mins(c.limit_minutes))} ${mins(c.limit_minutes)} limit`
    : c.check === 'share' ? `delivered ${c.share_pct}% within the limit against a ${c.target_pct}% target`
      : c.check === 'latency' ? `delivered ${fmt(c.actual_ms)} ms${/latency/i.test(name) ? '' : ' latency'} against ${an(fmt(c.limit_ms))} ${fmt(c.limit_ms)} ms limit`
        : `delivered ${c.uptime_pct}% uptime against a ${c.target_pct}% target`);
  const subject = name === 'The service' ? 'the service' : name;
  // one sentence: the uptime figure first when there is one, then any other check that failed
  const first = up || checks.find((c) => !c.met) || checks[0];
  const alsoFailed = checks.filter((c) => c !== first && !c.met);
  const lead = compliant == null
    ? `SLA NOT ASSESSED: ${subject}${over} cannot be judged because the question does not give ${missing.join('; ') || 'the SLA target and the measured figure'}.`
    : `${compliant ? 'SLA MET' : 'SLA NOT MET'}: ${subject}${over} ${phrase(first)}${alsoFailed.length ? `${first.met ? ', but' : ' and'} ${alsoFailed.map(phrase).join(' and ')}` : ''}.`;
  return {
    service: service || 'the service', period: period ? period.label : String(q.period || '').slice(0, 100),
    uptime_pct: up ? up.uptime_pct : null, sla_target_pct: up ? up.target_pct : target ? target.pct : null, compliant,
    lead,
    answer: [lead, ...working, ...(compliant != null && missing.length ? [`Not checked, still needed: ${missing.join('; ')}.`] : [])].join(' '),
    status: compliant == null ? 'not_decided' : 'calculated',
    checks, working, assumptions, missing: compliant == null && !missing.length ? ['the SLA target and the measured figure'] : missing,
    figures_from: 'the question as asked; arithmetic done in code',
    has_figures: Boolean(target || stated || hasDown || facts.timeLimits.length || facts.shares.length || facts.latency.length),
    period_ask: period?.ask || null, computed_at: now.toISOString(),
  };
}

// What Telegraph receives by default: the five standard fields and one sentence with the verdict and the
// figure that decides it. The working, assumptions and missing facts are at ?detail=full.
export function termsView(a) {
  return { service: a.service, period: a.period, uptime_pct: a.uptime_pct, sla_target_pct: a.sla_target_pct, compliant: a.compliant, answer: a.lead };
}
