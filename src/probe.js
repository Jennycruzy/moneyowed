// Live checks for SERVER_UPTIME_MONITOR and API_HEALTH_CHECK: probe the address now, and when it belongs to a
// vendor we track, add that vendor's own open incidents and its last-30-days uptime from the same history the
// SLA answers use. Private and internal addresses are refused before any connection is made.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import { readIncidents } from './store.js';
import { VENDORS } from './vendors.js';
import { answerSla } from './miner.js';
import { NOT_KEPT } from './statusstore.js';

const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_BODY = 64 * 1024;
const SLOW_MS = 2000;

// ---------- address safety
function privateV4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
}
export function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) return privateV4(ip);
  const x = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
  if (mapped) return privateV4(mapped[1]);
  return x === '::' || x === '::1' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8');
}
function safeLookup(hostname, opts, cb) {
  dns.lookup(hostname, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const bad = addrs.find((a) => isPrivateAddress(a.address));
    if (bad) { const e = new Error(`refused: ${hostname} resolves to a private or internal address`); e.code = 'PRIVATE_ADDRESS'; return cb(e); }
    if (opts && opts.all) return cb(null, addrs);
    return cb(null, addrs[0].address, addrs[0].family);
  });
}

// ---------- the question -> an address
const URL_RE = /\bhttps?:\/\/[^\s"'<>)]+/i;
const HOST_RE = /\b((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(?::\d{2,5})?(\/[^\s"'<>)]*)?/i;
export function targetFrom(q) {
  const text = String(q.url || q.endpoint || q.target || q.host || q.service || q.question || q.query || '').trim();
  let m = URL_RE.exec(text);
  if (m) return { url: m[0].replace(/[.,;]+$/, ''), text };
  m = HOST_RE.exec(text);
  if (m) return { url: `https://${m[0].replace(/[.,;]+$/, '')}`, text };
  return { url: null, text };
}

// the library's own TLS and socket wording, said plainly
export function plainError(e) {
  const s = String(e.message || '');
  if (/unsupported protocol|protocol version/i.test(s)) return 'the TLS handshake failed: the server only offers a TLS version that is too old to be accepted';
  if (e.code === 'EPROTO' || /ssl routines/i.test(s)) return 'the TLS handshake failed';
  if (e.code === 'ECONNRESET' || /ECONNRESET/.test(s)) return 'the server closed the connection before replying';
  if (e.code === 'ECONNREFUSED') return 'the connection was refused';
  return s;
}

// ---------- one request, redirects followed by hand so each hop is checked
function once(url, { method = 'GET', headers = {}, timing = false } = {}) {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(url); } catch { return resolve({ error: 'not a valid URL' }); }
    if (!/^https?:$/.test(u.protocol)) return resolve({ error: 'only http and https addresses are checked' });
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && isPrivateAddress(u.hostname.replace(/^\[|\]$/g, ''))) return resolve({ error: 'refused: private or internal address', refused: true });
    const t0 = process.hrtime.bigint();
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, { method, headers: { 'user-agent': 'moneyowed-uptime/1 (+https://moneyowed.38-49-216-59.sslip.io)', accept: '*/*', ...headers }, lookup: safeLookup, timeout: TIMEOUT_MS, ...(timing ? { agent: false } : {}) }, (res) => {
      const ttfb = Number(process.hrtime.bigint() - t0) / 1e6;
      if (timing) at.ip = res.socket?.remoteAddress || null;
      const chunks = []; let size = 0, total = 0;
      res.on('data', (c) => { total += c.length; if (size < MAX_BODY) { chunks.push(c); size += c.length; } });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, ttfb_ms: Math.round(ttfb), latency_ms: Math.round(Number(process.hrtime.bigint() - t0) / 1e6), body: Buffer.concat(chunks).subarray(0, MAX_BODY).toString('utf8'), bytes: total, truncated: total > MAX_BODY, ...(timing ? { timing: at } : {}) }));
      res.on('error', (e) => resolve({ error: e.message }));
    });
    const at = {}, since = () => Number(process.hrtime.bigint() - t0) / 1e6; if (timing) req.on('socket', (s) => { s.once('lookup', () => { at.dns = since(); }); s.once('connect', () => { at.tcp = since(); }); s.once('secureConnect', () => { at.tls = since(); }); });
    req.on('timeout', () => { req.destroy(); resolve({ error: `no response within ${TIMEOUT_MS / 1000} s`, timeout: true }); });
    req.on('error', (e) => resolve({ error: e.code === 'PRIVATE_ADDRESS' ? e.message : (e.code === 'ENOTFOUND' ? 'the host name does not resolve' : plainError(e)), refused: e.code === 'PRIVATE_ADDRESS', dns: e.code === 'ENOTFOUND' }));
    req.end();
  });
}

export async function probe(url, opts = {}) {
  const hops = [];
  let cur = url, r;
  const t0 = Date.now();
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    r = await once(cur, opts);
    // a connection cut once is tried a second time before it counts: one dropped connection is not an outage
    if (r.error && /closed the connection/.test(r.error)) { await new Promise((ok) => setTimeout(ok, 400)); const again = await once(cur, opts); r = again.error && /closed the connection/.test(again.error) ? { ...again, error: `${again.error}, on two tries` } : again; }
    hops.push({ url: cur, status: r.status ?? null });
    if (r.status >= 300 && r.status < 400 && r.headers?.location) { cur = new URL(r.headers.location, cur).toString(); continue; }
    break;
  }
  return { ...r, final_url: cur, redirects: hops.length - 1, total_ms: Date.now() - t0, checked_at: new Date().toISOString() };
}

// ---------- the vendor behind an address, and its own status
const HOST_VENDOR = [
  ['github', /(^|\.)github(usercontent)?\.com$|(^|\.)githubstatus\.com$/], ['bitbucket', /(^|\.)bitbucket\.org$/],
  ['jira', /(^|\.)atlassian\.net$/], ['vercel', /(^|\.)vercel\.(com|app)$|vercel-status\.com$/], ['digitalocean', /(^|\.)digitalocean\.com$/],
  ['twilio', /(^|\.)twilio\.com$/], ['linode', /(^|\.)linode\.com$/], ['mailgun', /(^|\.)mailgun\.(net|com)$/], ['sanity', /(^|\.)sanity\.io$|sanity-status\.com$/],
  ['prisma', /(^|\.)prisma\.io$|prisma-status\.com$/], ['mapbox', /(^|\.)mapbox\.com$/], ['buildkite', /(^|\.)buildkite\.com$|buildkitestatus\.com$/],
  ['aws', /(^|\.)amazonaws\.com$|(^|\.)aws\.amazon\.com$/], ['gcp', /(^|\.)googleapis\.com$|(^|\.)cloud\.google\.com$/], ['azure', /(^|\.)azure\.com$|(^|\.)windows\.net$|(^|\.)azurewebsites\.net$/],
];
export function vendorFor(url, text = '') {
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch { /* no url */ }
  const byHost = HOST_VENDOR.find(([, re]) => host && re.test(host));
  if (byHost) return byHost[0];
  const t = text.toLowerCase();
  const byName = VENDORS.find((v) => new RegExp(`\\b${v.name.toLowerCase().split(' ')[0].replace(/[^a-z]/g, '')}\\b`).test(t));
  return byName ? byName.vendor : null;
}

export function vendorStatus(vendor, now = new Date()) {
  const v = VENDORS.find((x) => x.vendor === vendor);
  if (!v || NOT_KEPT[vendor]) return null;
  let store;
  try { store = readIncidents(vendor); } catch { return null; }
  const open = (store.incidents || []).filter((i) => i.start && !i.end && !i.scheduled && new Date(i.start) <= now)
    .map((i) => ({ name: i.name, since: new Date(i.start).toISOString(), url: i.url || null }));
  let uptime = null;
  try {
    const a = answerSla({ service: v.name, period: 'last 30 days' }, { now });
    uptime = { uptime_pct: a.uptime_pct, sla_target_pct: a.sla_target_pct, period: a.period, covered_service: a.covered_service, downtime_minutes: a.downtime_minutes };
  } catch { /* per-region clouds need a region: open incidents only */ }
  return { vendor: v.name, status_page: `https://${v.host}`, open_incidents: open, last_30_days: uptime, history_collected_at: store.collected_at || null };
}

// The vendor's own status page, read live: hourly history can miss an incident opened minutes ago.
// Hosts come from our own vendor list, never from the question. Cached for 60 s; on any failure the stored history stands.
const LIVE_TTL_MS = 60000;
const liveCache = new Map();
export async function liveOpenIncidents(vendor, { fetchImpl = globalThis.fetch } = {}) {
  const v = VENDORS.find((x) => x.vendor === vendor);
  if (!v || v.source !== 'statuspage' || !v.host) return null;
  const hit = liveCache.get(vendor);
  if (hit && Date.now() - hit.at < LIVE_TTL_MS) return hit.value;
  let value = null;
  try {
    const res = await fetchImpl(`https://${v.host}/api/v2/incidents/unresolved.json`, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/json' } });
    if (res.ok) {
      const j = await res.json();
      value = (j.incidents || []).filter((i) => i.status !== 'scheduled')
        .map((i) => ({ name: i.name, since: i.started_at || i.created_at || null, impact: i.impact || null, url: i.shortlink || null }));
    }
  } catch { value = null; }
  liveCache.set(vendor, { at: Date.now(), value });
  return value;
}
async function withLive(vs, vendor) {
  if (!vs) return vs;
  const live = await liveOpenIncidents(vendor);
  if (live == null) return { ...vs, open_incidents_source: 'stored history' };
  return { ...vs, open_incidents: live, open_incidents_source: 'live status page' };
}

// ---------- answers
// a host that says the site itself is switched off or missing is answering for the site, not serving it
const switchedOff = (r) => { const x = String(r.headers?.['x-vercel-error'] || ''); return /^DEPLOYMENT_/.test(x) ? `HTTP ${r.status}: the host answers, but the site behind it is not being served (${x})` : null; };
const up = (r) => r.status != null && r.status < 500 && !switchedOff(r);
// an error the reply carries in its body while the status says success
export function bodyError(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const e = v.error ?? v.errors; if (e == null || e === false || e === 0 || e === '' || (Array.isArray(e) && !e.length) || (typeof e === 'object' && !Object.keys(e).length)) return null;
  const x = Array.isArray(e) ? e[0] : e, say = typeof x === 'string' ? x : x && typeof x === 'object' ? [x.code, x.message ?? x.info ?? x.detail ?? x.title].filter((y) => y != null && typeof y !== 'object').join(': ') : '';
  return say.replace(/\s+/g, ' ').slice(0, 160) || 'no message given';
}

function notChecked(kind, q, why) {
  const label = String(q.url || q.service || q.question || q.query || '').slice(0, 200) || 'the service';
  return {
    summary: `${label}: ${kind} NOT CHECKED. ${why[0].toUpperCase() + why.slice(1)}.`,
    check: { result: null, reasons: [why], summary: `NOT CHECKED: ${why}` },
    service: label, url: q.url || null, is_up: null, status_code: null, latency_ms: null,
    answer: `Not checked: ${why}. No status is guessed.`,
    status: 'not_checked',
    how_to_check: 'Give the full address of the service or endpoint, for example https://api.example.com/health.',
  };
}

export async function answerUptime(q, { now = new Date() } = {}) {
  const { url, text } = targetFrom(q);
  if (!url) return notChecked('UPTIME', q, 'no address was given to check');
  const timing = /\b(?:handshake|remote\s+(?:IP|address)|IP\s+address|(?:TLS|SSL)\s+(?:\w+\s+)?(?:time|timing|duration|latency|completion|negotiation|set-?up)|connect(?:ion)?\s+(?:time|timing|set-?up)|time\s+to\s+first\s+byte|TTFB|DNS\s+(?:lookup\s+|resolution\s+)?time|timing\s+breakdown|per[- ]phase|each\s+phase|(?:list|give|show|report)\s+(?:the\s+)?connect,\s+TLS|where\s+(?:is|does|did)\s+(?:the\s+|all\s+the\s+)?(?:latency|time|delay)\s+(?:is\s+)?(?:go(?:ing|es)?|spent|com(?:e|ing)\s+from))\b/i.test(`${q.question || q.query || ''}`), a = await probe(url, { timing });
  if (a.refused) return notChecked('UPTIME', { url }, 'the address is private or internal');
  const b = a.error && !a.dns ? await probe(url) : null;
  const probes = [a, b].filter(Boolean);
  const isUp = probes.some(up);
  const best = probes.find(up) || a;
  const vendor = vendorFor(best.final_url || url, text);
  const vs = vendor ? await withLive(vendorStatus(vendor, now), vendor) : null;
  const slow = isUp && best.latency_ms > SLOW_MS;
  const reasons = [];
  if (!isUp) reasons.push(a.error ? a.error : switchedOff(a) || `HTTP ${a.status}`);
  if (slow) reasons.push(`slow: ${best.latency_ms} ms (over ${SLOW_MS} ms)`);
  if (vs && vs.open_incidents.length) reasons.push(`${vs.vendor} reports ${vs.open_incidents.length} open incident${vs.open_incidents.length === 1 ? '' : 's'}`);
  const state = isUp ? (slow || (vs && vs.open_incidents.length) ? 'UP, DEGRADED' : 'UP') : 'DOWN';
  const line = isUp ? `HTTP ${best.status} in ${best.latency_ms} ms` : (a.error || `HTTP ${a.status}`);
  const hist = vs && vs.last_30_days ? ` ${vs.vendor}'s own status history gives ${vs.last_30_days.uptime_pct}% uptime over the last 30 days against a ${vs.last_30_days.sla_target_pct}% SLA target.` : '';
  return {
    summary: `${url} is ${state}: ${line}, checked ${best.checked_at}.${hist}`,
    check: { result: isUp ? 'up' : 'down', reasons, summary: `${state}: ${line}` },
    service: vs ? vs.vendor : new URL(url).hostname, url, is_up: isUp, status_code: best.status ?? null, latency_ms: best.latency_ms ?? null,
    ...(vs && vs.last_30_days ? { uptime_pct: vs.last_30_days.uptime_pct, uptime_period: 'last 30 days (vendor status history)', sla_target_pct: vs.last_30_days.sla_target_pct } : {}),
    answer: `${url} answered ${line} at ${best.checked_at}${probes.length > 1 ? ` (second probe: ${b.error || `HTTP ${b.status} in ${b.latency_ms} ms`})` : ''}.${vs ? ` ${vs.vendor} status page: ${vs.open_incidents.length ? vs.open_incidents.map((i) => i.name).join('; ') : 'no open incidents'}.` : ''}${hist}`,
    ...(best.timing ? { timing: best.timing } : {}), checked_at: best.checked_at,
    final_url: best.final_url, redirects: best.redirects,
    ...(vs ? { vendor_status: { status_page: vs.status_page, open_incidents: vs.open_incidents.slice(0, 5) } } : {}),
    status: 'checked', data_source: vs ? 'live HTTP probe plus the vendor\'s own public status page history' : 'live HTTP probe from one location',
    method: 'GET with redirects followed; up = any HTTP status below 500 within 8 s; one retry on a network error',
  };
}

// The default uptime answer: verdict first, an sla block that agrees with every field, the five numbers.
// The full answer above stays available behind ?detail=full.
export function uptimeView(a) {
  if (a.status === 'not_checked') {
    const why = a.check.reasons[0];
    return {
      url: a.url, is_up: null, status_code: null, latency_ms: null, error: why,
      summary: a.summary,
      sla: { breached: null, max_latency_ms: SLOW_MS, reasons: [why], summary: `NOT CHECKED: ${why}` },
      service: a.service, period: null, uptime_pct: null, sla_target_pct: null, compliant: null, data_source: null,
    };
  }
  const hist = a.uptime_pct != null;
  if (!hist) {
    // one live probe gives no uptime percentage and no SLA target: say what was measured, nothing more
    const slow = a.is_up && a.latency_ms > SLOW_MS;
    const open = a.vendor_status ? a.vendor_status.open_incidents.length : 0;
    const state = a.is_up ? (slow || open ? 'UP, DEGRADED' : 'UP') : 'DOWN';
    return {
      url: a.url, is_up: a.is_up, status_code: a.status_code, latency_ms: a.latency_ms, error: a.is_up ? null : a.check.reasons[0],
      summary: `${a.url} is ${state}: ${a.is_up ? `HTTP ${a.status_code} in ${a.latency_ms} ms` : a.check.reasons[0]}`,
      service: a.service, period: 'instant (single live check)', uptime_pct: null, sla_target_pct: null, compliant: null,
      note: 'one live check from one location; no uptime percentage over time is known for this address',
      data_source: a.data_source,
    };
  }
  const reasons = [];
  if (!a.is_up) reasons.push(`service down (${a.check.reasons[0]})`);
  else if (a.latency_ms > SLOW_MS) reasons.push(`slow: ${a.latency_ms} ms (over ${SLOW_MS} ms)`);
  const compliant = hist ? a.uptime_pct >= a.sla_target_pct : a.is_up && !(a.latency_ms > SLOW_MS);
  if (hist && !compliant) reasons.push(`30-day uptime ${a.uptime_pct}% below the ${a.sla_target_pct}% target`);
  const open = a.vendor_status ? a.vendor_status.open_incidents.length : 0;
  if (open) reasons.push(`${a.service} reports ${open} open incident${open === 1 ? '' : 's'}`);
  const state = a.is_up ? (a.latency_ms > SLOW_MS || open ? 'UP, DEGRADED' : 'UP') : 'DOWN';
  return {
    url: a.url, is_up: a.is_up, status_code: a.status_code, latency_ms: a.latency_ms, error: a.is_up ? null : a.check.reasons[0],
    summary: `${a.url} is ${state}: ${a.is_up ? `HTTP ${a.status_code} in ${a.latency_ms} ms` : a.check.reasons[0]}`,
    sla: { breached: reasons.length > 0, max_latency_ms: SLOW_MS, reasons, summary: reasons.length ? `SLA BREACHED: ${reasons.join('; ')}` : 'SLA MET: service within agreed limits' },
    service: a.service,
    period: 'last 30 days (vendor status history)',
    uptime_pct: a.uptime_pct,
    sla_target_pct: a.sla_target_pct,
    compliant,
    data_source: a.data_source,
  };
}

// the server is up and turned this check away: that is about access, and says nothing about an outage
const REFUSED = { 401: 'the server is up and asks for credentials this check does not have; not an outage', 403: 'the server is up and refused this automated check; not an outage, and it does not show whether other visitors are served', 429: 'the server is up and is limiting the rate of requests; not an outage' };
// What the question asks to see from the reply itself: a named field of the JSON body ("the args object") or a response
// header ("what ETag does it return"). The value is copied from the live reply, cut at 300 characters.
export function askedOfReply(asked, v, headers = {}) {
  const t = String(asked || ''), out = [], show = (x) => { const j = JSON.stringify(x); return j.length > 300 ? `${j.slice(0, 300)}… (cut here)` : j; };
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const k of Object.keys(v)) {
    const e = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (out.length < 4 && /^[A-Za-z_][\w-]{0,40}$/.test(k) && new RegExp(`\\b(?:field|key|property|entry|value\\s+of)\\s+(?:named\\s+|called\\s+)?[\`'"‘“]?${e}\\b|[\`'"‘“]${e}[\`'"’”]|\\b${e}[\`'"’”]?\\s+(?:object|field|key|property|array|value|entry|list)\\b`, 'i').test(t)) out.push(`${k} = ${show(v[k])}`);
  }
  const wantsHeader = /\bheaders?\b/i.test(t), heads = [...new Set([...t.matchAll(/\b(etag|cache-control|last-modified|retry-after|strict-transport-security|content-encoding|content-length|x-[a-z][a-z0-9-]+)\b/gi)].map((m) => m[1].toLowerCase()))].filter((h) => h === 'etag' || wantsHeader).slice(0, 3);
  const hs = heads.map((h) => { const val = headers[h], n = h === 'etag' ? 'ETag' : h.replace(/(^|-)([a-z])/g, (_, d, c) => d + c.toUpperCase()); return val == null ? `there is no ${n} header` : `the ${n} header is ${String(val).slice(0, 200)}`; });
  const why = heads.includes('etag') && /\b(?:good\s+for|used?\s+for|purpose|why|what\s+(?:is|does)\s+(?:it|that|an?\s+etag)|mean)\b/i.test(t) ? ' An ETag names one version of the resource: a client sends it back in If-None-Match and gets 304 Not Modified with no body when nothing changed, which saves the transfer, and If-Match with it stops an update from overwriting a newer version.' : '';
  if (!out.length && !hs.length) return null;
  return `In the live reply ${[out.length ? `the JSON body has ${out.join(' and ')}` : '', ...hs].filter(Boolean).join('; ')}.${why}`;
}
export async function answerApiHealth(q, { now = new Date() } = {}) {
  const { url, text } = targetFrom(q);
  if (!url) return notChecked('API HEALTH', q, 'no endpoint address was given to check');
  const r = await probe(url, { headers: { accept: 'application/json, */*;q=0.5' } });
  if (r.refused) return notChecked('API HEALTH', { url }, 'the address is private or internal');
  const ctype = String(r.headers?.['content-type'] || '').split(';')[0] || null;
  let json = null, body = null;
  // only the first 64 KB is read: a longer body cannot be judged, so its JSON is not marked invalid
  if (r.body && /json/.test(ctype || '') && r.truncated) json = { valid: null, truncated: true, bytes: r.bytes };
  else if (r.body && /json/.test(ctype || '')) { try { const v = JSON.parse(r.body); body = v; json = { valid: true, error: bodyError(v), type: Array.isArray(v) ? 'array' : typeof v, all: v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : null, keys: v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).slice(0, 8) : undefined }; } catch { json = { valid: false }; } }
  const vendor = vendorFor(r.final_url || url, text);
  const vs = vendor ? await withLive(vendorStatus(vendor, now), vendor) : null;
  const reasons = [];
  if (r.error) reasons.push(r.error);
  else if (r.status >= 500) reasons.push(`server error HTTP ${r.status}`);
  else if (REFUSED[r.status]) reasons.push(`HTTP ${r.status}: ${REFUSED[r.status]}${/\/graphql\/?$/.test(new URL(url).pathname) && json?.valid ? '. A GraphQL address expects a POST with a query, often with a token, so refusing a plain request with a well-formed JSON message is its normal behaviour and speaks for a working API' : ''}`);
  else if (r.status >= 400) reasons.push(`client error HTTP ${r.status} (the endpoint answers; the request was refused)`);
  if (r.latency_ms > SLOW_MS) reasons.push(`slow: ${r.latency_ms} ms (over ${SLOW_MS} ms)`);
  const asked = String(q.question || q.query || q.prompt || ''), fine = r.status != null && r.status < 400, off = !r.error && switchedOff(r);
  const faults = [];
  if (off) { reasons.length = 0; faults.push(off); }
  if (fine && json?.valid && json.error) faults.push(`the status says success but the body reports an error (${json.error})`);
  if (fine && ctype && !/json/i.test(ctype) && (!r.truncated || /html/i.test(ctype)) && /\bJSON\b/i.test(asked) && !/[{[]\s*"/.test(asked)) { let ok = false; try { JSON.parse(r.body); ok = true; } catch { /* not JSON */ } if (!ok) faults.push(`JSON was asked for but the reply is ${ctype}`); }
  // "contains an object with a 'name' and 'email' field"
  const names = /\b(?:fields?|keys?|propert(?:y|ies))\b/i.test(asked) ? [...asked.matchAll(/['"‘“]([A-Za-z_]\w{0,40})['"’”]/g)].map((m) => m[1]) : [];
  if (fine && json?.valid && json.all && !json.error) { const gone = names.filter((k) => !json.all.includes(k)); if (gone.length) faults.push(`the body has no ${gone.map((k) => `"${k}"`).join(' or ')} field`); }
  if (json) delete json.all; if (json && !json.error) delete json.error;
  reasons.push(...faults);
  if (json && json.valid === false) reasons.push('content-type says JSON but the body does not parse');
  if (vs && vs.open_incidents.length) reasons.push(`${vs.vendor} reports ${vs.open_incidents.length} open incident${vs.open_incidents.length === 1 ? '' : 's'}`);
  const reachable = r.status != null && r.status < 500;
  const healthy = reachable && r.status < 400 && !faults.length && !(json && json.valid === false) && !(r.latency_ms > SLOW_MS) && !(vs && vs.open_incidents.length);
  const state = healthy ? 'HEALTHY' : reachable ? 'DEGRADED' : 'UNHEALTHY';
  const said = r.status != null && !r.error ? askedOfReply(asked, body, r.headers || {}) : null;
  const line = r.error ? r.error : `HTTP ${r.status} in ${r.latency_ms} ms${ctype ? `, ${ctype}` : ''}${json ? (json.valid ? ', valid JSON' : json.valid === false ? ', invalid JSON' : ', JSON not checked (body over 64 KB)') : ''}`;
  return {
    summary: `${url} is ${state}: ${line}, checked ${r.checked_at}.${vs ? ` ${vs.vendor} status page: ${vs.open_incidents.length ? `${vs.open_incidents.length} open incident(s)` : 'no open incidents'}.` : ''}`,
    check: { result: healthy ? 'healthy' : reachable ? 'degraded' : 'unhealthy', reasons, summary: `${state}: ${line}` },
    service: vs ? vs.vendor : (() => { try { return new URL(url).hostname; } catch { return url; } })(), url,
    healthy, is_up: reachable, status_code: r.status ?? null, latency_ms: r.error ? null : r.latency_ms, ttfb_ms: r.ttfb_ms ?? null,
    content_type: ctype, ...(json ? { json } : {}), ...(said ? { asked_of_reply: said } : {}),
    answer: `${said ? `${said} ` : ''}${url}: ${line} at ${r.checked_at}.${reasons.length ? ` ${reasons.join('; ')}.` : ' No problems found.'}`,
    final_url: r.final_url, redirects: r.redirects,
    ...(vs ? { vendor_status: { status_page: vs.status_page, open_incidents: vs.open_incidents.slice(0, 5), ...(vs.last_30_days ? { uptime_pct_last_30_days: vs.last_30_days.uptime_pct } : {}) } } : {}),
    status: 'checked', data_source: vs ? 'live HTTP request plus the vendor\'s own public status page' : 'live HTTP request from one location',
    method: 'GET with Accept: application/json, redirects followed; healthy = HTTP 2xx/3xx under 2 s with a parseable body and no open vendor incident',
  };
}

// What the miner routes return to Telegraph: one plain-language answer that states every fact the check measured
// and what it does not measure, with the measured facts beside it as fields. ?detail=full gives everything.
const SCOPE_UPTIME = 'This is one live check from one location at the time of the request, not an uptime percentage over time.';
const SCOPE_HEALTH = 'This is one live request from one location at the time of the check, not a measure of uptime over time.';
const incidentsLine = (a) => {
  const vs = a.vendor_status; if (!vs) return '';
  const n = vs.open_incidents.length;
  return n ? ` ${a.service}'s status page shows ${n} open incident${n === 1 ? '' : 's'}: ${vs.open_incidents.map((i) => i.name).join('; ')}.` : ` ${a.service}'s status page shows no open incidents.`;
};
const dnsLine = (a) => (/does not resolve/.test(a.check.reasons[0] || '') ? ' The failure is at the DNS layer: the name has no address, so no connection could be tried.' : '');
// a latency limit or a place named in the question: the limit is judged, and a place this check does not run from is said
const FROM = /\b[Ff]rom\s+(?:(?:our|your|the|a|monitoring|locations?|probes?|servers?|in|at)\s+)*((?:[A-Z][a-z]+|US|USA|EU|UK|APAC|EMEA)(?:[ -](?:[A-Z][a-z]+|East|West|[0-9]))*)/;
export function askedLimits(q, a) {
  const t = String(q?.question || q?.query || ''), m = /\b(?:below|under|less\s+than|within|at\s+most|no\s+more\s+than|faster\s+than|exceed(?:s|ing)?|over|above|max(?:imum)?(?:\s+of)?)\s*(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec(?:onds?)?)\b/i.exec(t), place = (FROM.exec(t) || [])[1]; let s = '';
  if (m && a?.is_up && a.latency_ms != null) { const lim = +m[1] * (/^m/i.test(m[2]) ? 1 : 1000); s += ` ${a.latency_ms} ms is ${a.latency_ms <= lim ? 'within' : 'over'} the ${lim} ms limit in the question; it covers the whole request, connection and handshake included.`; }
  if (place && a?.is_up != null) s += ` This check does not run from ${place}, so the ${a.is_up ? 'time seen' : 'result'} there is not known.`;
  return s;
}
// A certificate fault is not a dead server: the machine accepted the connection and presented a certificate, and the client
// refused it. The check still fails, and the sentence says which of the two it is.
const CERT_FAULT = /certificate|self[- ]signed|altnames?|unable to verify|hostname\/ip does not match/i;
const certLine = (reason) => (CERT_FAULT.test(String(reason || '')) ? ' The server itself is running: it accepted the connection and presented its certificate, and the check stopped there because the certificate does not pass, so no HTTP status was read. A browser or any client that checks certificates refuses it the same way; putting a valid certificate on the server fixes it.' : '');
// the phase that takes the most of one answer
function where(g, all) {
  if (g.tls == null || g.tcp == null) return ''; const parts = [['the name lookup', g.dns ?? 0], ['the TCP connection', g.tcp - (g.dns ?? 0)], ['the TLS handshake', g.tls - g.tcp], ['waiting for the server and reading its reply', all - g.tls]].sort((x, y) => y[1] - x[1])[0];
  return parts[1] > 0 && all > 0 ? ` Most of the time went on ${parts[0]}: ${parts[1].toFixed(1)} of ${all} ms.` : '';
}
export function uptimeAnswer(a) {
  if (a.status === 'not_checked') return { answer: `${a.url || 'This request'} was not checked: ${a.check.reasons[0]}. Nothing was measured, so no up or down verdict is given.` };
  const slow = a.is_up && a.latency_ms > SLOW_MS;
  const down = a.is_up ? null : a.check.reasons[0];
  let s = a.is_up
    ? `Yes, ${a.url} is up right now. It answered HTTP ${a.status_code} in ${a.latency_ms} ms to a live request from one location.${slow ? ` That is slow (over ${SLOW_MS} ms).` : ''}`
    : CERT_FAULT.test(a.check.reasons[0] || '') ? `No, ${a.url} fails an uptime check right now: ${a.check.reasons[0]}.${certLine(a.check.reasons[0])}` : `No, ${a.url} is down right now: ${a.check.reasons[0]}.${dnsLine(a)}`;
  const g = a.timing, ms = (x) => `${x.toFixed(1)} ms`; if (a.is_up && g?.ip) s = `SNAPSHOT of ${a.url} at ${a.checked_at.slice(0, 19)}Z: HTTP ${a.status_code}; remote IP ${g.ip}${g.tls != null && g.tcp != null ? `; TLS handshake ${ms(g.tls - g.tcp)}, complete ${ms(g.tls)} after the request began` : ''}${g.tcp != null ? `; TCP connection ${ms(g.tcp - (g.dns ?? 0))}` : ''}${g.dns != null ? `; name lookup ${ms(g.dns)}` : ''}; whole answer ${a.latency_ms} ms.${where(g, a.latency_ms)} It is up. Measured from one location; the address can differ elsewhere.`;
  s += incidentsLine(a);
  s += a.uptime_pct != null
    ? ` ${a.service}'s own status history gives ${a.uptime_pct}% uptime over the last 30 days${a.uptime_pct >= a.sla_target_pct ? ', at or above' : ', below'} the ${a.sla_target_pct}% target in its SLA. The live check is a single point in time.`
    : '';
  // the verdict, one sentence for people, then the same facts as fields for programs
  return { verdict: a.is_up ? 'up' : 'down', answer: s, url: a.url, is_up: a.is_up, status_code: a.status_code, latency_ms: a.latency_ms, error: down, source: 'live HTTP request from one location', scope: SCOPE_UPTIME };
}
// "is https://shop.example.org currently meeting a basic availability commitment?": a site with no stated figures
// and no incident record of its own gets one live reading, said as what it is
export const asksSiteNow = (q) => { const t = String(q.question || q.query || q.prompt || ''), all = `${q.service || ''} ${q.url || ''} ${t}`; return /https?:\/\/[^\s"'<>]+\.[a-z]{2,}/i.test(all) && /\b(?:currently|right\s+now|at\s+present|at\s+this\s+moment|as\s+of\s+now|now|live)\b/i.test(t) && /\b(?:availab\w+|uptime|up|online|reachable|responding|respond)\b/i.test(t) && !/\d(?:\.\d+)?\s*%|\b\d+\s*(?:minutes?|hours?|mins?)\b/i.test(t); };
export function siteReading(a, v, q = {}) {
  if (!a || a.status === 'not_checked') return null;
  const at = String(a.checked_at || '').slice(0, 16).replace('T', ' '), lead = a.is_up ? [`Yes, ${a.url} is up right now.`, `It answered HTTP ${a.status_code} in ${a.latency_ms} ms to a live request from one location.`] : [`No, ${a.url} is down right now: ${v.error}.`], rest = lead.reduce((x, y) => (x.startsWith(y) ? x.slice(y.length).trim() : x), String(v.answer || '').trim()).replace(/\s*The live check is a single point in time\.\s*$/, '').trim();
  const head = a.is_up ? `MEETING IT RIGHT NOW, ON ONE LIVE READING: ${a.url} answered HTTP ${a.status_code} in ${a.latency_ms} ms at ${at} UTC, asked from one location` : `NOT MEETING IT RIGHT NOW: ${a.url} is down at ${at} UTC: ${v.error || 'it did not answer'}`;
  return { service: a.url, period: q.period || null, uptime_pct: null, sla_target_pct: null, compliant: !!a.is_up, is_up: !!a.is_up, status_code: a.status_code ?? null, latency_ms: a.latency_ms ?? null, checked_at: a.checked_at, source: 'one live HTTP request from one location',
    answer: `${head}.${rest ? ` ${rest}` : ''} That is the evidence for this moment only. ${a.is_up ? 'A verdict for the whole' : 'How long it has been down, and a verdict for the whole'} ${q.period ? `of ${q.period}` : 'period'} needs the readings of the period or the incident record of the service, and none is held for this address, so no uptime percentage is stated.` };
}
export function apiHealthAnswer(a) {
  if (a.status === 'not_checked') return { answer: `${a.url || 'This request'} was not checked: ${a.check.reasons[0]}. Nothing was measured, so no health verdict is given.` };
  const st = a.check.result;
  let s = a.status_code == null
    ? `${a.url} is ${st}: ${CERT_FAULT.test(a.check.reasons[0] || '') ? `the secure connection failed (${a.check.reasons[0]}).${certLine(a.check.reasons[0])}` : `it did not answer (${a.check.reasons[0]}).`}${dnsLine(a)}`
    : `${a.url} ${REFUSED[a.status_code] && st === 'degraded' ? 'is reachable, but its health is not confirmed' : `is ${st}`}: it answered HTTP ${a.status_code} in ${a.latency_ms} ms${a.content_type ? ` with ${a.content_type}` : ''}${a.json ? (a.json.valid ? `, and the body is valid JSON${a.json.type === 'object' && a.json.keys ? `: an object with ${a.json.keys.length}${a.json.keys.length >= 8 ? ' or more' : ''} top-level field${a.json.keys.length === 1 ? '' : 's'} (${a.json.keys.join(', ')})` : a.json.type === 'array' ? ' (an array)' : ''}` : a.json.valid === false ? ', but the body is not valid JSON' : `; the body is ${Math.round(a.json.bytes / 1024)} KB, longer than the 64 KB read, so its JSON was not checked`) : ''}.`;
  const other = a.check.reasons.filter((r) => !(a.status_code == null && r === a.check.reasons[0]));
  if (other.length) s += ` Problems: ${other.join('; ')}.`;
  else if (a.status_code != null) s += ' No problems found.';
  s += incidentsLine(a);
  s += ` ${SCOPE_HEALTH}`;
  if (a.asked_of_reply) s = `${a.asked_of_reply} ${s}`;
  return { answer: s, url: a.url, healthy: a.healthy, status_code: a.status_code, latency_ms: a.latency_ms, content_type: a.content_type ?? null };
}

// The default API health answer: the full answer without fields that repeat another one
// (check.summary, json.keys, an equal ttfb_ms, a final_url equal to url, zero redirects).
// Shorter answers fit the scorer's 512-token window whole. The full answer stays behind ?detail=full.
export function apiHealthView(a) {
  if (a.status === 'not_checked') return a;
  const v = { ...a, check: { ...a.check } };
  delete v.check.summary;
  if (v.json) { v.json = { ...v.json }; delete v.json.keys; }
  if (v.ttfb_ms === v.latency_ms) delete v.ttfb_ms;
  if (v.final_url === v.url) delete v.final_url;
  if (v.redirects === 0) delete v.redirects;
  return v;
}
