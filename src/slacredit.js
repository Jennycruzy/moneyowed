// Short SLA credit cases: "SLA 99.95%/mo; credit of MRC 50%<99,25%<99.5,...; +10% if outage>4h;
// excl maint notice>=72h, customer equip/config/power; claim within 30d. Sep25: circuit down 380 min (...). Filed 10 Sep. Claims 35%."
// Every number in the answer is worked out here: month length, counted minutes, uptime, tier, bonus, claim window.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmt = (n, d = 3) => Number(n.toFixed(d)).toString();
const day = (t) => { const d = new Date(t); return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export function parseCase(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const target = /(\d{2}(?:\.\d+)?)\s*%\s*\/\s*mo/i.exec(t);
  const tiersRaw = [...t.matchAll(/(\d+(?:\.\d+)?)\s*%\s*<\s*(\d{2}(?:\.\d+)?)/g)];
  if (!target || tiersRaw.length < 1 || !/\bcredit\b/i.test(t)) return null;
  const tiers = tiersRaw.map((m) => ({ credit: Number(m[1]), below: Number(m[2]) })).sort((a, b) => a.below - b.below);
  const bonus = /\+\s*(\d+(?:\.\d+)?)\s*%\s*if\s+(?:an?\s+)?outage\s*>\s*(\d+(?:\.\d+)?)\s*(h|hours?|m|min)/i.exec(t);
  const win = /(?:claims?\s+after|claim\s+within|within)\s+(\d+)\s*d(?:ays)?\b/i.exec(t);
  const notice = /(\d+)\s*h\s*-?\s*notice|notice\s*(?:>=|≥|of at least)\s*(\d+)\s*h/i.exec(t);
  const custExcl = /customer\s+equip/i.test(t);

  // the facts: everything after "Facts:" or after the first "Mon25:" marker
  const mm = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s?'?(\d{2}|\d{4})\s*:/i.exec(t);
  if (!mm) return null;
  const facts = t.slice(mm.index + mm[0].length).trim();
  const mon = MONTHS.indexOf(mm[1].slice(0, 3).toLowerCase());
  const year = mm[2].length === 2 ? 2000 + Number(mm[2]) : Number(mm[2]);
  const terms = t.slice(0, mm.index).replace(/Facts:\s*$/i, '').trim();
  return {
    terms, facts, mon, year,
    target: Number(target[1]), tiers,
    bonus: bonus ? { credit: Number(bonus[1]), overMin: Number(bonus[2]) * (/^h/i.test(bonus[3]) ? 60 : 1) } : null,
    windowDays: win ? Number(win[1]) : null,
    noticeH: notice ? Number(notice[1] || notice[2]) : null,
    custExcl,
  };
}

function minutesOf(s) {
  const m = /(\d+(?:\.\d+)?)\s*(min|minutes|m|h|hrs?|hours?)\b/i.exec(s);
  if (!m) return null;
  return Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1);
}

const CUSTOMER_CAUSE = /customer(?:'s)?\s+(?:router|equip\w*|firewall|config\w*|power|device|site|os|image|lan|switch)|replac\w*\s+optic\s+in\s+customer|new\s+optic\s+in\s+customer|customer\s+\w*\s*unpowered|unpowered|site\s+ups/i;

export function solveCase(c) {
  const f = c.facts;
  const monthMin = new Date(Date.UTC(c.year, c.mon + 1, 0)).getUTCDate() * 1440;
  const monthDays = monthMin / 1440;
  const monthLabel = `${MONTH_NAMES[c.mon]} ${c.year}`;
  const segs = [];
  const noOutage = /\bno outage\b|\bup all month\b|\bcircuit up\b/i.test(f);
  const notes = [];
  if (!noOutage) {
    // split "down 120 min in maintenance notified 6 days ahead + 30 min unplanned" into pieces
    const body = f.split(/\.\s+(?=Filed|Claim)/i)[0];
    for (const part of body.split(/\s\+\s|\+(?=\s*\d)/)) {
      const mins = minutesOf(part);
      if (mins == null) continue;
      let excluded = null;
      if (/maint/i.test(part)) {
        const nd = /notified\s+(\d+)\s*(d|days?|h|hours?)/i.exec(part);
        const aheadH = nd ? Number(nd[1]) * (/^d/i.test(nd[2]) ? 24 : 1) : null;
        if (c.noticeH != null && aheadH != null && aheadH >= c.noticeH) excluded = `planned maintenance notified ${nd[1]} ${/^d/i.test(nd[2]) ? 'days' : 'hours'} ahead (the exclusion needs ${c.noticeH} hours)`;
        else if (aheadH != null) notes.push(`the maintenance notice of ${nd[1]} ${nd[2]} is shorter than ${c.noticeH} hours, so those minutes count`);
      }
      segs.push({ mins, excluded, text: part.trim() });
    }
    if (segs.length && c.custExcl && CUSTOMER_CAUSE.test(f)) {
      for (const s of segs) if (!s.excluded) s.excluded = 'the cause was the customer\'s own equipment, configuration or power, which the SLA excludes';
    }
  }
  const counted = segs.filter((s) => !s.excluded).reduce((a, s) => a + s.mins, 0);
  const excludedMin = segs.filter((s) => s.excluded).reduce((a, s) => a + s.mins, 0);
  const uptime = 100 * (1 - counted / monthMin);
  const met = uptime >= c.target;
  const tier = c.tiers.find((x) => uptime < x.below) || null;
  let credit = met ? 0 : (tier ? tier.credit : 0);
  const longest = Math.max(0, ...segs.filter((s) => !s.excluded).map((s) => s.mins));
  const bonusApplies = Boolean(c.bonus && !met && longest > c.bonus.overMin);
  if (bonusApplies) credit += c.bonus.credit;

  // claim window: counted from the end of the month the outage happened in
  const monthEnd = Date.UTC(c.year, c.mon + 1, 0);
  const lastDay = c.windowDays != null ? monthEnd + c.windowDays * 86400000 : null;
  const fm = /filed\s+(?:on\s+)?(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?(?:\s+(\d{4}))?/i.exec(f);
  let filed = null;
  if (fm) {
    const fmon = MONTHS.indexOf(fm[2].slice(0, 3).toLowerCase());
    let fy = fm[3] ? Number(fm[3]) : c.year;
    if (!fm[3] && fmon < c.mon) fy += 1;
    filed = Date.UTC(fy, fmon, Number(fm[1]));
  }
  const late = filed != null && lastDay != null && filed > lastDay;
  const cl = /claims?\s+(\d+(?:\.\d+)?)\s*%/i.exec(f);
  const claimed = cl ? Number(cl[1]) : null;
  const claimReason = /claims?\s+\d+(?:\.\d+)?\s*%\s*(for\s+[^.]+)/i.exec(f)?.[1] || null;
  const owed = late ? 0 : credit;

  // verdict for the claim
  let verdict;
  if (met || credit === 0) verdict = 'No credit owed';
  else if (late) verdict = 'Credit lost: claim filed late';
  else verdict = `Credit owed: ${owed}% of MRC`;
  let claimLine = '';
  if (claimed != null) {
    if (owed === claimed) claimLine = `The ${claimed}% claim is correct.`;
    else if (owed === 0) claimLine = `The ${claimed}% claim should be rejected; 0% is owed.`;
    else if (claimed > owed) claimLine = `The ${claimed}% claim is too high; only ${owed}% is owed.`;
    else claimLine = `The ${claimed}% claim is too low; ${owed}% is owed.`;
    if (claimReason && /lost|sales|revenue|profit|damage|slow/i.test(claimReason)) claimLine += ` A claim ${claimReason} is not what the SLA pays: the credit depends only on monthly uptime.`;
  }

  const lines = [];
  lines.push(`${monthLabel} has ${monthDays} days = ${monthMin.toLocaleString('en-US')} minutes.`);
  if (noOutage || !segs.length) lines.push('There was no outage of the service, so 0 minutes count as downtime.');
  for (const s of segs) lines.push(s.excluded ? `${fmt(s.mins, 1)} min excluded: ${s.excluded}.` : `${fmt(s.mins, 1)} min counted as downtime.`);
  lines.push(`Uptime = 1 - ${fmt(counted, 1)} / ${monthMin} = ${fmt(uptime)}% against the ${c.target}% target, so the SLA was ${met ? 'met' : 'missed'}.`);
  if (!met) lines.push(tier ? `${fmt(uptime)}% is below ${tier.below}%, so the tier credit is ${tier.credit}% of MRC.` : 'No credit tier applies.');
  if (c.bonus && !met) lines.push(bonusApplies ? `The longest counted outage (${fmt(longest, 0)} min) is over ${c.bonus.overMin} min, so +${c.bonus.credit}% applies: ${credit}% in total.` : `No counted outage was over ${c.bonus.overMin} min, so the +${c.bonus.credit}% does not apply.`);
  if (lastDay != null) {
    if (filed != null) lines.push(`The claim window is ${c.windowDays} days after the end of ${monthLabel}, so the last day is ${day(lastDay)}; it was filed ${day(filed)}, which is ${late ? 'too late, so the credit is lost' : 'on time'}.`);
    else if (credit > 0) lines.push(`The claim must be filed within ${c.windowDays} days after the end of ${monthLabel}: by ${day(lastDay)}.`);
  }
  if (claimLine) lines.push(claimLine);
  for (const n of notes) lines.push(`Note: ${n}.`);

  const summary = `${verdict.toUpperCase()}. ${lines.join(' ')}`;
  // the same result in a few short sentences
  const b = [];
  b.push(`${verdict}.`);
  const exc = segs.filter((s) => s.excluded);
  b.push(`${monthLabel}: ${fmt(counted, 1)} of ${monthMin.toLocaleString('en-US')} minutes count as downtime${exc.length ? ` (${fmt(excludedMin, 1)} min excluded: ${exc[0].excluded.replace(/ \(the exclusion needs \d+ hours\)/, '')})` : ''}, so uptime is ${fmt(uptime)}% against ${c.target}%: SLA ${met ? 'met' : 'missed'}.`);
  if (!met && tier) b.push(`Tier credit ${tier.credit}%${bonusApplies ? ` + ${c.bonus.credit}% for an outage over ${c.bonus.overMin / 60} h = ${credit}%` : ''}.`);
  if (lastDay != null && credit > 0) b.push(filed != null ? `Filed ${day(filed)}; deadline ${day(lastDay)} (${c.windowDays} days after month end): ${late ? 'late, credit lost' : 'on time'}.` : `Claim by ${day(lastDay)} (${c.windowDays} days after month end).`);
  if (claimLine) b.push(claimLine);
  const brief = b.join(' ');
  return {
    verdict,
    obligations: [
      `MUST | the carrier | keep ${c.target}% monthly uptime or credit the MRC (${c.tiers.map((x) => `${x.credit}% below ${x.below}%`).join(', ')}${c.bonus ? `, +${c.bonus.credit}% if one outage is over ${c.bonus.overMin} min` : ''})`,
      ...(c.windowDays != null ? [`MUST | the customer | claim the credit within ${c.windowDays} days${lastDay != null ? ` (by ${day(lastDay)})` : ''}`] : []),
    ],
    clauses: [c.terms],
    summary,
    brief,
    credit_pct_owed: owed,
    uptime_pct: Number(uptime.toFixed(4)),
    downtime_minutes_counted: counted,
    downtime_minutes_excluded: excludedMin,
    claimed_pct: claimed,
    claim_deadline: lastDay != null ? new Date(lastDay).toISOString().slice(0, 10) : null,
  };
}

export function answerCreditCase(text) {
  const c = parseCase(text);
  if (!c) return null;
  return solveCase(c);
}
