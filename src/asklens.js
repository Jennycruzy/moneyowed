// AskLens (another app on Telegraph) checks a web link or a wallet address with paid Telegraph miners and gives one
// verdict. MONEY OWED asks it about the place a claim is sent to, and about a wallet a bill asks to be paid to.
// A link verdict is kept for a day, so a claim page never waits on it and AskLens is asked at most once a day per link.
import fs from 'node:fs';
import path from 'node:path';

export const ASKLENS_URL = process.env.ASKLENS_URL || 'https://asklens-zoox.onrender.com';
const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const scanners = (n) => `${n} scanner${n === 1 ? '' : 's'}`;

async function post(route, body, { base = ASKLENS_URL, fetchFn = fetch, timeoutMs = 90000 } = {}) {
  // AskLens runs on a host that sleeps when idle; the first call can take most of a minute
  const res = await fetchFn(`${base}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.message || `AskLens returned HTTP ${res.status}`);
  return j;
}

// overall: safe | suspicious | malicious | caution | unavailable (AskLens's own words)
// status: safe (at least two scanners said safe, none disagreed), warning (any scanner flagged it), unconfirmed (no clear answer)
export function linkStatus(j) {
  if (j.overall === 'safe') return 'safe';
  if (j.overall === 'malicious' || j.overall === 'suspicious' || (j.malicious || 0) + (j.suspicious || 0) > 0) return 'warning';
  return 'unconfirmed';
}

export async function askLensUrl(url, opts = {}) {
  const now = (opts.now || (() => new Date()))();
  try {
    const j = await post('/api/clipguard/check-url', { url }, opts);
    return {
      url, checked_at: now.toISOString(), status: linkStatus(j), overall: j.overall || null,
      answered: j.answeredCount ?? null, asked: j.totalCount ?? null, safe: j.safe ?? 0, flagged: (j.malicious || 0) + (j.suspicious || 0),
      signal_hash: j.signalHash || null,
      scanners: (j.results || []).map((r) => ({ miner: r.miner, miner_id: r.minerId || null, verdict: r.ok ? r.verdict : 'no answer', signal_hash: r.signalHash || null, ...(r.ok ? {} : { why: String(r.error || r.reason || '').slice(0, 160) || null }) })),
    };
  } catch (e) {
    return { url, checked_at: now.toISOString(), status: 'unconfirmed', overall: 'unavailable', error: String(e.message || e).slice(0, 160), answered: 0, asked: null, safe: 0, flagged: 0, signal_hash: null, scanners: [] };
  }
}

export const isEvmAddress = (a) => typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a.trim());

// status: safe | dangerous | unchecked
export async function askLensWallet(address, { chain = 'eth', ...opts } = {}) {
  const now = (opts.now || (() => new Date()))();
  try {
    const j = await post('/api/clipguard/check-wallet', { address, chain }, opts);
    const status = j.overall === 'dangerous' ? 'dangerous' : j.overall === 'safe' ? 'safe' : 'unchecked';
    return { address, chain, checked_at: now.toISOString(), status, label: j.label || null, reason: j.reason || null, confidence: j.confidence ?? null, miner: j.miner || null, signal_hash: j.signalHash || null };
  } catch (e) {
    return { address, chain, checked_at: now.toISOString(), status: 'unchecked', reason: String(e.message || e).slice(0, 160), signal_hash: null };
  }
}

// One plain line for a person, from a link check (or none yet).
export function linkLabel(c) {
  if (!c) return { tone: 'none', text: 'Not checked by AskLens yet.' };
  const day = c.checked_at.slice(0, 10);
  if (c.status === 'safe') return { tone: 'ok', text: `Link checked by AskLens on ${day}: safe (${c.safe} of ${scanners(c.asked)} on Telegraph).` };
  if (c.status === 'warning') return { tone: 'warn', text: `Warning: AskLens scanners flagged this link on ${day} (${c.flagged} of ${scanners(c.asked)}). Do not paste the claim there; open the vendor's site yourself and find its support page.` };
  return { tone: 'none', text: `AskLens could not confirm this link on ${day} (${c.answered || 0} of ${c.asked == null ? 'its' : c.asked} ${c.asked === 1 ? 'scanner' : 'scanners'} answered). It is the vendor's own address shown above; open it yourself rather than from a message.` };
}

// Store of link checks, kept in the data folder.
export class LinkChecks {
  constructor({ file = path.resolve(process.env.MONEYOWED_DATA || 'data', 'linkchecks.json'), check = askLensUrl, ttl = DAY, now = () => new Date() } = {}) {
    this.file = file; this.check = check; this.ttl = ttl; this.now = now; this.busy = new Map();
    try { this.saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { this.saved = {}; }
  }
  get(url) { return this.saved[url] || null; }
  // a link no scanner answered is asked again after an hour; an answered one after a day
  stale(url) { const c = this.get(url); return !c || this.now() - new Date(c.checked_at) > (c.answered ? this.ttl : Math.min(this.ttl, HOUR)); }
  // ask AskLens again if the saved answer is older than a day; one call per link at a time
  refresh(url) {
    if (!this.stale(url)) return Promise.resolve(this.get(url));
    if (this.busy.has(url)) return this.busy.get(url);
    const p = this.check(url, { now: this.now }).then((c) => {
      this.saved[url] = c;
      try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(this.saved, null, 1)); } catch { /* kept in memory */ }
      return c;
    }).finally(() => this.busy.delete(url));
    this.busy.set(url, p);
    return p;
  }
}
