// Questions about Upptime's own published summary: "the 24-hour uptime against the calendar-year figure for
// https://www.google.com in the summary committed 2026-07-12T02:38:24Z". The file is read from the project's public
// repository at that commit, and the two figures are compared as published. Nothing is measured or filled in here.
const REPO = 'upptime/upptime', FILE = 'history/summary.json';
const SITES = /https?:\/\/(?:www\.google\.com|en\.wikipedia\.org|news\.ycombinator\.com)\b/i;
const WINDOWS = [['uptimeDay', 'the last 24 hours', /\b(?:24[- ]hours?|calendar-day|one-day|daily|1-day|day-lookback)\b/gi], ['uptimeWeek', 'the last week', /\b(?:calendar-week|7-day|weekly|one-week|week-lookback)\b/gi], ['uptimeMonth', 'the last month', /\b(?:calendar-month|30-day|monthly|one-month|month-lookback)\b/gi], ['uptimeYear', 'the last year', /\b(?:calendar-year|365-day|yearly|annual|one-year|year-lookback)\b/gi], ['uptime', 'its whole record', /\b(?:all-time|overall|since launch|whole-history|lifetime)\b/gi]];

export function readUpptime(q = {}) {
  const t = [q.question || q.query || q.prompt || '', q.service || ''].join(' ').replace(/[`*]/g, '').replace(/\s+/g, ' ');
  const at = /\b(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?Z\b/.exec(t), site = /https?:\/\/[^\s"'<>),;]+/i.exec(t.replace(/https?:\/\/opendatacommons\S*/gi, ''));
  if (!site || !(/\bupptime\b/i.test(t) || (at && SITES.test(site[0]) && /\b(?:committed|publication|summary|published)\b/i.test(t)))) return null;
  const found = WINDOWS.flatMap(([key, words, re]) => [...t.matchAll(re)].slice(0, 1).map((m) => ({ key, words, at: m.index }))).sort((a, b) => a.at - b.at);
  if (!found.length) return null;
  return { site: site[0].replace(/[.']+s?$/, '').replace(/\/$/, ''), at: at ? `${at[1]}Z` : null, subject: found[0], reference: found[1] || null };
}

const cache = new Map();
async function published(at, fetcher) {
  const key = at || `latest-${new Date().toISOString().slice(0, 13)}`; if (cache.has(key)) return cache.get(key);
  const get = async (url) => { const r = await fetcher(url, { signal: AbortSignal.timeout(7000), headers: { accept: 'application/json', 'user-agent': 'uptime-record-reader' } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
  const list = await get(`https://api.github.com/repos/${REPO}/commits?path=${FILE}&per_page=1${at ? `&until=${at}` : ''}`);
  const c = Array.isArray(list) ? list[0] : null; if (!c) return null;
  const value = { sha: c.sha, date: c.commit.committer.date, sites: await get(`https://raw.githubusercontent.com/${REPO}/${c.sha}/${FILE}`) };
  if (cache.size > 200) cache.clear(); cache.set(key, value);
  return value;
}

// Null when the question is not about this record. A record that cannot be read is said to be unread, never guessed.
export async function answerUpptime(q, { fetcher = globalThis.fetch } = {}) {
  const a = readUpptime(q); if (!a) return null;
  const base = { service: a.site, period: a.subject.words, uptime_pct: null, sla_target_pct: null, compliant: null };
  let rec; try { rec = await published(a.at, fetcher); } catch { return { ...base, answer: `SLA NOT ASSESSED: Upptime's public record could not be read just now, so no figure is given for ${a.site}. Ask again in a few minutes.` }; }
  if (!rec) return { ...base, answer: `SLA NOT ASSESSED: Upptime's public record holds no summary from ${a.at} or earlier.` };
  const row = rec.sites.find((s) => String(s.url).replace(/\/$/, '') === a.site), pct = (k) => { const m = /^(\d{1,3}(?:\.\d+)?)%$/.exec(row?.[k] || ''); return m ? +m[1] : null; };
  if (!row) return { ...base, answer: `SLA NOT ASSESSED: ${a.site} is not among the sites in Upptime's summary of ${rec.date}.` };
  const x = pct(a.subject.key), y = a.reference ? pct(a.reference.key) : null, exact = !a.at || rec.date === a.at;
  const src = `Source: ${REPO} on GitHub, ${FILE}, commit ${rec.sha.slice(0, 10)}, ${exact ? 'committed' : `the last one before the time asked, committed`} ${rec.date} (Upptime, ODbL 1.0).`;
  if (x == null || (a.reference && y == null)) return { ...base, answer: `SLA NOT ASSESSED: that summary gives no readable figure for ${x == null ? a.subject.key : a.reference.key}. ${src}` };
  if (!a.reference) return { ...base, uptime_pct: x, answer: `${a.site} had ${row[a.subject.key]} uptime over ${a.subject.words} (${a.subject.key}). ${src}` };
  const met = x >= y;
  return { ...base, uptime_pct: x, sla_target_pct: y, compliant: met,
    answer: `SLA ${met ? 'MET' : 'NOT MET'}: ${a.site} had ${row[a.subject.key]} uptime over ${a.subject.words} (${a.subject.key}) against a reference of ${row[a.reference.key]} over ${a.reference.words} (${a.reference.key}), so it is ${x === y ? 'equal to the reference, which counts as meeting it' : met ? 'at or above the reference' : 'below the reference'}. ${src}` };
}
