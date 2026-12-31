// The provider record: every incident a provider published on its own status page, with the time of each post.
// Built from the raw archive only (scripts/status-build.js), so each field traces back to archived bytes with a sha256.
// The credit engine keeps its own files in data/incidents; nothing here changes them.
import fs from 'node:fs';
import path from 'node:path';
import { toDate } from './lib/time.js';
import { normalizeStatuspageIncident } from './sources/statuspage.js';
import { normalizeAws, parseAzurePirs } from './sources/clouds.js';

const dir = () => path.resolve(process.env.MONEYOWED_DATA || 'data', 'status');
const safeDate = (v) => { try { return toDate(v); } catch { return null; } };
const iso = (v) => { const d = safeDate(v); return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; };
const uniq = (a) => [...new Set(a.filter(Boolean))];

export const STATUS_PAGE = {
  aws: 'https://health.aws.amazon.com/health/status',
  gcp: 'https://status.cloud.google.com',
  azure: 'https://azure.status.microsoft/en-us/status/history/',
};
// AWS and Microsoft do not allow what their status pages publish to be used in a paid service, so no record of theirs is
// kept for the miners: a question about either is answered with that, and with the address of its own page.
export const NOT_KEPT = { aws: ['AWS', 'https://health.aws.amazon.com/health/status'], azure: ['Azure', 'https://azure.status.microsoft/en-us/status/history/'] };
// What each record can and cannot show, said in every answer that depends on it.
export const RECORD_NOTE = {
  aws: 'AWS keeps about a year of events on its public history feed; this record holds every event read from it.',
  gcp: 'Incidents Google Cloud published on its public status page.',
  azure: 'Azure publishes a review only for larger incidents, and only after the event, so smaller incidents are not in this record and the time each review was published is not recorded.',
  statuspage: 'Incidents the provider published on its own public status page.',
};

// ---------- Statuspage: one incident, with the time each update was really written
// A provider can back-date a post: "display_at" is the time it shows, "created_at" the time it was written.
// Times shown to a reader use the provider's stated times; what was known at a cut-off uses the written times.
export function statuspageEvent(v, raw, sha256 = null, readAt = null) {
  const i = raw.incident || raw;
  const n = normalizeStatuspageIncident(v.vendor, i, sha256, v.host);
  const updates = (i.incident_updates || []).map((u) => ({ shown: iso(u.display_at || u.created_at), written: iso(u.created_at || u.display_at), status: u.status || null, body: String(u.body || ''), affected: u.affected_components || [] })).filter((u) => u.written);
  const posts = updates.map((u) => ({ at: u.written, status: u.status })).sort((a, b) => a.at.localeCompare(b.at));
  // when each stated time was written down (the earliest post that carries it)
  const wrote = new Map();
  for (const u of updates) if (u.shown && (!wrote.has(u.shown) || wrote.get(u.shown) > u.written)) wrote.set(u.shown, u.written);
  const planned = Boolean(i.scheduled_for);
  // an incident filed under a past date was really published when its first post was written
  const published = [iso(i.created_at), posts[0] ? posts[0].at : null].filter(Boolean).sort().pop() || null;
  let start = planned ? iso(i.scheduled_for) : iso(n.start);
  let end = planned ? iso(i.resolved_at || i.scheduled_until) : iso(n.end);
  const closing = updates.filter((u) => u.status === 'resolved' || u.status === 'completed').map((u) => u.written).sort()[0];
  const endPosted = end ? closing || (posts.length ? posts[posts.length - 1].at : null) : null;
  // Posted after the fact: first written after the time it gives as resolved, or first written already resolved.
  // Its start field then holds the time of writing, not of the trouble, so the window is taken from the times the
  // posts themselves state, if they state one; otherwise it has no window and is never placed in time.
  const byWritten = updates.slice().sort((a, b) => a.written.localeCompare(b.written));
  const shown = updates.map((u) => u.shown).filter(Boolean).sort();
  const firstIsClosing = byWritten.length > 0 && (byWritten[0].status === 'resolved' || byWritten[0].status === 'postmortem');
  const retro = !planned && Boolean(end && published && (Date.parse(published) - Date.parse(end) > 60000 || firstIsClosing));
  let filedUnder = null, summary = null;
  if (retro) {
    filedUnder = iso(i.created_at) || shown[0] || null;
    summary = (byWritten[0]?.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400) || null;
    if (shown.length && Date.parse(end) - Date.parse(shown[0]) >= 60000) start = shown[0];
    else { start = null; end = null; }
  } else if (!planned && start && end && end < start) {
    // a start field later than the resolution contradicts the provider's own posts: the first post's stated time is used
    if (shown.length && shown[0] <= end) start = shown[0];
    else { start = null; end = null; }
  }
  // The credit engine's windows end with the incident. While an incident is still open, a component the provider
  // still marks as out has an open window: it is read here from the same posts.
  const stillOut = [];
  if (!planned && !retro && start && !end) {
    const state = new Map();
    for (const u of byWritten) {
      for (const ac of u.affected) {
        const key = ac.code || ac.name;
        if (ac.new_status === 'partial_outage' || ac.new_status === 'major_outage') {
          if (!state.has(key)) state.set(key, { start: u.shown, start_posted_at: u.written, scope: ac.name, level: ac.new_status });
          else if (ac.new_status === 'major_outage') state.get(key).level = 'major_outage';
        } else state.delete(key);
      }
    }
    for (const w of state.values()) stillOut.push({ start: w.start, end: null, scope: w.scope, level: w.level, start_posted_at: w.start_posted_at });
  }
  return {
    id: String(i.id || i.code), title: String(i.name || '').slice(0, 300), impact: i.impact || null,
    // the provider's own class: a planned window, or an incident it gave the impact "maintenance"
    scheduled: planned || i.impact === 'maintenance',
    start, end, published_at: published, ...(end && endPosted ? { end_posted_at: endPosted } : {}),
    ...(retro ? { retroactive: true, filed_under: filedUnder, summary } : {}),
    posts,
    services: uniq(n.components.map((c) => c.name)), regions: [],
    outage_windows: retro && !start ? [] : [...n.component_windows.map((w) => {
      const ws = iso(w.start), we = iso(w.end);
      return { start: ws, end: we, scope: w.component, level: w.status, ...(wrote.has(ws) ? { start_posted_at: wrote.get(ws) } : {}), ...(we && wrote.has(we) ? { end_posted_at: wrote.get(we) } : {}) };
    }), ...stillOut],
    url: n.url, sha256, read_at: iso(readAt),
  };
}

// ---------- AWS: the feed lists one entry per impacted service; one event is counted once
const AWS_LEVEL = { 1: 'informational', 2: 'degradation', 3: 'disruption' };
export function awsEvents(v, data, sha256 = null, readAt = null) {
  const groups = new Map();
  for (const [key, events] of Object.entries(data || {})) {
    for (const ev of events || []) {
      const ts = (ev.event_log || []).map((l) => Number(l.timestamp)).filter(Number.isFinite);
      if (!ts.length) continue;
      const gid = ev.arn || `${key}|${Math.min(...ts)}`;
      if (!groups.has(gid)) groups.set(gid, { id: gid, title: ev.summary || key, posts: new Map(), rows: new Map(), max: 0, resolved: false, last: new Map() });
      const g = groups.get(gid);
      if (/^\s*\[RESOLVED\]/i.test(ev.summary || '')) g.resolved = true;
      // the latest state AWS gives each service in this event; "0" is back to normal
      for (const c of [...(ev.impacted_service_status_changes || [])].sort((a, b) => Number(a.timestamp) - Number(b.timestamp))) g.last.set(String(c.service), String(c.current_status));
      for (const l of ev.event_log) {
        const at = iso(Number(l.timestamp));
        if (at) g.posts.set(at, { at, status: l.status != null ? String(l.status) : null });
      }
      for (const r of normalizeAws(v.vendor, { [key]: [ev] }, sha256)) g.rows.set(r.id, r);
      g.max = Math.max(g.max, Number(ev.status) || 0);
    }
  }
  const out = [];
  for (const g of groups.values()) {
    const posts = [...g.posts.values()].sort((a, b) => a.at.localeCompare(b.at));
    const rows = [...g.rows.values()];
    const max = Math.max(g.max, ...rows.map((r) => Number(r.max_status) || 0));
    const closed = g.resolved || (g.last.size > 0 && [...g.last.values()].every((x) => x === '0'));
    const named = uniq(rows.flatMap((r) => r.locations || []).filter((l) => l !== 'global'));
    const arnRegion = String(g.id).startsWith('arn:') ? g.id.split(':')[3] : '';
    const regions = named.length ? named : arnRegion && arnRegion !== 'global' ? [arnRegion] : ['global'];
    out.push({
      id: g.id, title: String(g.title).replace(/^\s*\[RESOLVED\]\s*/i, '').slice(0, 300), impact: AWS_LEVEL[max] || null, scheduled: false,
      // AWS closes an event by marking its title and setting every service back to normal. Until it does, the event has no end:
      // the last post is only the latest news, not the finish.
      start: posts[0].at, end: closed ? posts[posts.length - 1].at : null, published_at: posts[0].at, posts,
      services: uniq(rows.map((r) => r.service_name)), regions: regions.sort(),
      // a service still marked as disrupted in an event AWS has not closed has an open window, not one that stops at the last post
      outage_windows: rows.flatMap((r) => {
        const state = g.last.get(String(r.id).split('#').pop());
        const stillOut = !closed && (state == null || Number(state) >= 3);
        return (r.windows || []).map((w, i, all) => ({ start: iso(w.start), end: stillOut && i === all.length - 1 ? null : iso(w.end), scope: `${r.service_name} (${(r.locations || [])[0] || 'global'})`, level: 'disruption' }));
      }),
      url: STATUS_PAGE.aws, sha256, ...(closed ? {} : { read_at: iso(readAt) }),
    });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

// ---------- Google Cloud
export function gcpEvent(v, x, sha256 = null, readAt = null) {
  const posts = (x.updates || []).map((u) => ({ at: iso(u.created || u.when), status: u.status || null })).filter((u) => u.at).sort((a, b) => a.at.localeCompare(b.at));
  const regions = uniq([...(x.previously_affected_locations || []), ...(x.currently_affected_locations || [])].map((l) => l.id));
  const start = iso(x.begin), end = iso(x.end);
  const services = uniq((x.affected_products || []).map((p) => p.title));
  // Google states the end in a post written at or after it: the end is known from that post on
  const available = posts.find((p) => p.status === 'AVAILABLE');
  const endPosted = end ? (available ? available.at : posts.length ? posts[posts.length - 1].at : null) : null;
  return {
    id: String(x.id), title: String(x.external_desc || '').split('\n')[0].slice(0, 300), impact: x.severity || null, status_impact: x.status_impact || null, scheduled: false,
    start, end, published_at: iso(x.created) || (posts[0] ? posts[0].at : null), ...(endPosted ? { end_posted_at: endPosted } : {}), posts,
    services, regions: regions.sort(),
    outage_windows: x.status_impact === 'SERVICE_OUTAGE' && start && end ? [{ start, end, scope: services.slice(0, 3).join(', ') || 'Google Cloud', level: 'SERVICE_OUTAGE', ...(endPosted ? { end_posted_at: endPosted } : {}) }] : [],
    url: x.uri ? `https://status.cloud.google.com/${x.uri}` : STATUS_PAGE.gcp, sha256, ...(end ? {} : { read_at: iso(readAt) }),
  };
}

// ---------- Azure: published reviews. The region is read from the review's own title and "What happened" text.
export const AZURE_REGIONS = [
  'Australia Central 2', 'Australia Central', 'Australia East', 'Australia Southeast', 'Brazil South', 'Canada Central', 'Canada East',
  'Central India', 'Central US', 'East Asia', 'East US 2', 'East US', 'France Central', 'Germany West Central', 'Israel Central', 'Italy North',
  'Japan East', 'Japan West', 'Korea Central', 'Mexico Central', 'New Zealand North', 'North Central US', 'North Europe', 'Norway East',
  'Poland Central', 'Qatar Central', 'South Africa North', 'South Central US', 'South India', 'Southeast Asia', 'Spain Central', 'Sweden Central',
  'Switzerland North', 'UAE North', 'UK South', 'UK West', 'West Central US', 'West Europe', 'West India', 'West US 2', 'West US 3', 'West US',
];
export function azureRegionsIn(text) {
  const t = String(text || '');
  return AZURE_REGIONS.filter((name) => new RegExp(`\\b${name.replace(/ /g, '\\s+')}\\b(?!\\s*\\d)`, 'i').test(t));
}
// The impact window as the review states it. The credit engine reads one sentence shape; reviews also use short
// month names, a zone after each time, "between" mid-sentence and "Starting at ... full mitigation was not until ...".
// A time zone other than UTC is used only when the review names it; an unclear one leaves the window unread.
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const monthOf = (w) => { const k = String(w || '').toLowerCase().replace(/\.$/, ''); const m = MONTHS[k] ?? MONTHS[k.slice(0, 3)]; return k.length >= 3 && m !== undefined && 'january february march april may june july august september october november december'.split(' ')[m].startsWith(k.replace(/^sept$/, 'sep')) ? m : null; };
function zoneHours(z, text) {
  const k = String(z || 'UTC').toUpperCase();
  if (k === 'UTC') return 0;
  if (k === 'EST') return -5;
  if (k === 'EDT') return -4;
  if (k === 'CST') return /China/.test(text.slice(0, 500)) ? 8 : null;
  return null;
}
export function azureWindow(text) {
  const t = String(text || '');
  const T = '(?:approximately\\s+)?(\\d{1,2}):(\\d{2})\\s*(UTC|EST|EDT|CST)?';
  const D = '(\\d{1,2})\\s+([A-Za-z]{3,9})\\.?,?';
  const a = new RegExp(`between\\s+${T}(?:\\s+on\\s+${D}(?:\\s+(\\d{4}))?)?\\s+and\\s+(?:until\\s+)?${T}\\s+on\\s+${D}\\s+(\\d{4})`, 'i').exec(t);
  const at = (y, mo, d, h, mi, off) => new Date(Date.UTC(+y, mo, +d, +h, +mi) - off * 3600000);
  if (a) {
    const [, h1, m1, z1, d1, mo1, y1, h2, m2, z2, d2, mo2, y2] = a;
    const off = zoneHours(z2 || z1, t);
    const M2 = monthOf(mo2), M1 = mo1 ? monthOf(mo1) : M2;
    if (off === null || M2 === null || M1 === null) return null;
    const end = at(y2, M2, d2, h2, m2, off);
    let start = at(y1 || y2, M1, d1 || d2, h1, m1, off);
    if (start > end && !d1) start = new Date(start - 86400000);
    return start <= end ? { start, end } : null;
  }
  const s = new RegExp(`starting at\\s+${T}\\s+on\\s+${D}\\s+(\\d{4})`, 'i').exec(t);
  const e = new RegExp(`full(?:y)? mitigat\\w+\\s+(?:was not until|by|at)\\s+${T}\\s+on\\s+${D}\\s+(\\d{4})`, 'i').exec(t);
  if (s && e) {
    const so = zoneHours(s[3], t), eo = zoneHours(e[3], t);
    const sm = monthOf(s[5]), em = monthOf(e[5]);
    if (so === null || eo === null || sm === null || em === null) return null;
    const start = at(s[6], sm, s[4], s[1], s[2], so), end = at(e[6], em, e[4], e[1], e[2], eo);
    return start <= end ? { start, end } : null;
  }
  return null;
}

export function azureEvents(v, pages) {
  const seen = new Set();
  const out = [];
  for (const { html, sha256 } of pages) {
    for (const x of parseAzurePirs(html, sha256)) {
      if (seen.has(x.id)) continue;
      seen.add(x.id);
      // "... and again between ..." means two separate windows: one start-to-end figure would count the gap as downtime
      const twice = /\band again between\b/i.test(x.text || '');
      const w = twice ? null : x.start && x.end ? { start: x.start, end: x.end } : azureWindow(x.text);
      out.push({
        id: String(x.id), title: String(x.name || '').replace(/^Post Incident Review \(PIR\)\s*[–-]\s*/, '').slice(0, 300), impact: null, scheduled: false,
        start: w ? iso(w.start) : null, end: w ? iso(w.end) : null, published_at: null, posts: [],
        services: [], regions: azureRegionsIn(`${x.name}\n${x.text}`), window_readable: Boolean(w),
        outage_windows: [], url: x.url, sha256, review: true,
      });
    }
  }
  return out;
}

// ---------- the store
export function writeStatus(provider, payload) {
  fs.mkdirSync(dir(), { recursive: true });
  const body = { provider, built_at: new Date().toISOString(), ...payload };
  const f = path.join(dir(), `${provider}.json`);
  fs.writeFileSync(`${f}.tmp`, JSON.stringify(body));
  fs.renameSync(`${f}.tmp`, f);
  return body;
}

const cache = new Map();
export function readStatus(provider) {
  const f = path.join(dir(), `${provider}.json`);
  let st;
  try { st = fs.statSync(f); } catch { return null; }
  const hit = cache.get(f);
  if (hit && hit.mtimeMs === st.mtimeMs) return hit.value;
  const value = JSON.parse(fs.readFileSync(f, 'utf8'));
  cache.set(f, { mtimeMs: st.mtimeMs, value });
  return value;
}
export function heldProviders() {
  let files = [];
  try { files = fs.readdirSync(dir()); } catch { return []; }
  return files.filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
}
