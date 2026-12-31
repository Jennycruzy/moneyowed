// Which vulnerability to fix first. Severity is read from NVD, known exploitation from CISA's KEV catalogue and the chance
// of exploitation from FIRST's EPSS; what the question says about each asset is weighed with them by one stated rule.
// Findings with no CVE number are ranked on the figures the question gives. No language model; nothing missing is guessed.
import fs from 'node:fs';
import path from 'node:path';
import { flawsIn, packagesIn } from './secreview.js';

const UA = { 'user-agent': 'vuln-triage/1.0', accept: 'application/json' }, DAY = 864e5, HOUR = 36e5;
const NVD = 'https://services.nvd.nist.gov/rest/json/cves/2.0?cveIds=', EPSS = 'https://api.first.org/data/v1/epss?cve=', KEV = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', ORG = 'https://cveawg.mitre.org/api/cve/';
// names given by their finders; only ones with a single main CVE
export const NICK = { log4shell: 'CVE-2021-44228', heartbleed: 'CVE-2014-0160', shellshock: 'CVE-2014-6271', eternalblue: 'CVE-2017-0144', bluekeep: 'CVE-2019-0708', zerologon: 'CVE-2020-1472', printnightmare: 'CVE-2021-34527', proxylogon: 'CVE-2021-26855', spring4shell: 'CVE-2022-22965', follina: 'CVE-2022-30190', 'dirty pipe': 'CVE-2022-0847', 'dirty cow': 'CVE-2016-5195', pwnkit: 'CVE-2021-4034', regresshion: 'CVE-2024-6387', 'citrix bleed': 'CVE-2023-4966', citrixbleed: 'CVE-2023-4966', looney: 'CVE-2023-4911', ghostcat: 'CVE-2020-1938', react2shell: 'CVE-2025-55182' };
export const band = (s) => (s >= 9 ? 'critical' : s >= 7 ? 'high' : s >= 4 ? 'medium' : s > 0 ? 'low' : 'none');
export const pct = (e) => { const p = e * 100; return p >= 99.95 ? 'over 99.9%' : p >= 10 ? `${p.toFixed(1)}%` : p >= 0.1 ? `${p.toFixed(1)}%` : 'under 0.1%'; };

// ---- the public records, each kept for a day so that a source that is down does not lose what was read
const mem = new Map(); let kev = null, kevBusy = null;
const dir = () => path.join(process.env.MONEYOWED_DATA || 'data', 'triage');
const save = (n, v) => { try { fs.mkdirSync(dir(), { recursive: true }); const f = path.join(dir(), n); fs.writeFileSync(`${f}.new`, JSON.stringify(v)); fs.renameSync(`${f}.new`, f); } catch { /* the answer does not depend on it */ } };
export async function getJson(url, ms = 9000) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
export function readKev(d) { return { day: String(d.dateReleased || '').slice(0, 10), of: Object.fromEntries((d.vulnerabilities || []).map((v) => [v.cveID, { added: v.dateAdded, due: v.dueDate, ransom: /^known$/i.test(v.knownRansomwareCampaignUse || ''), name: `${v.vendorProject} ${v.product}`.trim() }])) }; }
export async function loadKev() {
  if (kev && Date.now() - kev.at < 6 * HOUR) return kev;
  kevBusy ||= (async () => {
    try { const k = readKev(await getJson(KEV, 12000)); if (Object.keys(k.of).length < 1000) throw new Error('short file'); kev = { ...k, at: Date.now() }; save('kev.json', kev); }
    catch (e) { if (!kev) { try { kev = JSON.parse(fs.readFileSync(path.join(dir(), 'kev.json'), 'utf8')); } catch { /* none kept */ } } if (!kev) throw e; }
    return kev;
  })().finally(() => { kevBusy = null; });
  return kevBusy;
}
// who gave a score: NVD names them by address or by a code
export const scorer = (by) => (by === 'NVD' ? 'NVD' : by === '134c704f-9b21-4f2e-91b3-4a467353bcc0' ? 'CISA' : !by || /@|^[0-9a-f-]{30,}$/.test(by) ? 'its vendor' : by);
export function readNvd(c) {
  const m = c.metrics || {}, all = [...(m.cvssMetricV31 || []), ...(m.cvssMetricV30 || [])], own = all.find((x) => x.source === 'nvd@nist.gov') || all.find((x) => x.type === 'Primary') || all[0] || (m.cvssMetricV40 || [])[0] || (m.cvssMetricV2 || [])[0], text = (c.descriptions || []).find((d) => d.lang === 'en')?.value || '';
  return { id: c.id, state: /reject/i.test(c.vulnStatus || '') ? 'rejected' : 'published', cvss: own ? own.cvssData.baseScore : null, version: own ? own.cvssData.version : null, vector: own ? own.cvssData.vectorString : null, by: !own ? null : own.source === 'nvd@nist.gov' ? 'NVD' : own.source, v2: (c.metrics?.cvssMetricV2 || []).map((x) => ({ cvss: x.cvssData.baseScore, vector: x.cvssData.vectorString }))[0] || null, v4: (c.metrics?.cvssMetricV40 || []).map((x) => ({ cvss: x.cvssData.baseScore, vector: x.cvssData.vectorString, by: x.source === 'nvd@nist.gov' ? 'NVD' : x.source }))[0] || null, other: all.filter((x) => x !== own && x.cvssData.baseScore !== own?.cvssData.baseScore).map((x) => ({ by: x.source, cvss: x.cvssData.baseScore }))[0] || null, text: text.replace(/\s+/g, ' ').trim(), published: String(c.published || '').slice(0, 10) };
}
export function readOrg(d) {
  const c = d.containers?.cna || {}, ms = [c, ...(d.containers?.adp || [])].flatMap((x) => x.metrics || []).map((x) => x.cvssV3_1 || x.cvssV3_0 || x.cvssV4_0).filter(Boolean), m = ms[0];
  return { id: d.cveMetadata.cveId, state: /reject/i.test(d.cveMetadata.state || '') ? 'rejected' : 'published', cvss: m ? m.baseScore : null, version: m ? m.version : null, vector: m ? m.vectorString : null, by: m ? 'the CVE record' : null, other: null, text: ((c.descriptions || []).find((x) => /^en/.test(x.lang))?.value || '').replace(/\s+/g, ' ').trim(), published: String(d.cveMetadata.datePublished || '').slice(0, 10) };
}
// NVD allows a few requests a minute: its records are kept, used for a day, and used for a week when NVD does not answer
const nvdKept = new Map(), fromNvd = (rows) => { for (const x of rows) { nvdKept.delete(x.id); nvdKept.set(x.id, x); } while (nvdKept.size > 6000) nvdKept.delete(nvdKept.keys().next().value); };
export const nvdOne = async (id) => { const d = await getJson(NVD + id, 9000); return d.vulnerabilities?.[0] ? readNvd(d.vulnerabilities[0].cve) : null; };
const askNvd = async (ids, ms) => { const d = await getJson(NVD + ids.join(','), ms); const at = Date.now(), rows = (d.vulnerabilities || []).map((v) => ({ ...readNvd(v.cve), at })); fromNvd(rows); return rows; };
export async function records(ids, { ask = askNvd, json = getJson } = {}) {
  const out = new Map(), miss = [], now = Date.now(), have = new Map(), old = (i, d) => { const k = nvdKept.get(i); return k && now - k.at < d * DAY ? k : null; };
  for (const i of ids) { const k = old(i, 1.5); if (k) have.set(i, k); }
  const want = ids.filter((i) => !have.has(i)), cold = ids.filter((i) => !(mem.get(i)?.until > now));
  const [, ep] = await Promise.all([want.length ? ask(want).then((g) => { for (const x of g) have.set(x.id, x); }).catch(() => null) : null, cold.length ? json(EPSS + cold.join(',')).then((d) => { for (const i of cold) mem.set(i, { p: null, until: now + 6 * HOUR }); for (const x of d.data) mem.set(x.cve, { p: +x.epss, until: now + 6 * HOUR }); return true; }).catch(() => false) : true]);
  while (mem.size > 6000) mem.delete(mem.keys().next().value);
  for (const i of want) if (!have.has(i) && old(i, 7)) have.set(i, old(i, 7));
  // a record NVD does not give is asked for from the CVE programme itself
  await Promise.all(want.filter((i) => !have.has(i)).slice(0, 25).map(async (i) => { try { have.set(i, { ...readOrg(await json(ORG + i)), at: now }); } catch (e) { miss.push({ id: i, why: /HTTP 404/.test(e.message) ? 'no such record' : 'not readable now' }); } }));
  for (const [i, x] of have) out.set(i, { ...x, epss: mem.get(i)?.p ?? null, epssRead: ep || mem.has(i) });
  return { out, miss };
}
// every CVE that CISA lists as exploited is read from NVD ahead of time, slowly, in the background
export async function warmTriage() {
  try {
    if (!nvdKept.size) { try { fromNvd(JSON.parse(fs.readFileSync(path.join(dir(), 'nvd-scores.json'), 'utf8'))); } catch { /* first start */ } }
    const k = await loadKev(), ids = Object.keys(k.of).filter((i) => !(Date.now() - nvdKept.get(i)?.at < 0.8 * DAY)); let bad = 0;
    for (let n = 0; n < ids.length && bad < 4; n += 50) { try { await askNvd(ids.slice(n, n + 50), 30000); } catch { bad++; } await new Promise((z) => setTimeout(z, 9000).unref()); }
    if (ids.length) save('nvd-scores.json', [...nvdKept.values()]);
  } catch (e) { console.error('triage records:', e.message); }
}

// ---- what the question says about each finding
const EXPOSED = /\b(?:internet[- ](?:facing|exposed|accessible|reachable)|public(?:ly)?[- ](?:facing|exposed|accessible|reachable)|external(?:ly)?[- ](?:facing|exposed)|exposed to the internet|public (?:\w+[- ]){0,2}(?:web ?)?(?:site|server|shop|store|portal|API|app(?:lication)?)|customer (?:portal|website)|customer[- ]facing|perimeter|edge (?:device|vpn|gateway|firewall)|DMZ)\b/i;
const INSIDE = /\b(?:internal(?:[- ](?:only|facing))?|intranet|behind (?:a |the )?(?:vpn|firewall)|not (?:internet|externally|publicly)[- ]?(?:facing|exposed|reachable|accessible)|no internet (?:access|exposure)|lab|local(?:ly)? only|exposed internally|internally (?:exposed|reachable|accessible|hosted)|corporate LAN|after (?:gaining|getting) (?:an? )?(?:initial )?foothold|not (?:directly )?exposed to the internet)\b/i, NEG = /\b(?:not|never|isn't|aren't|no)\b[^.,;]{0,25}\b(?:internet|public(?:ly)?|external(?:ly)?)\b/i;
const SHUT = /\b(?:air[- ]?gapped|isolated|not reachable|unreachable|decommission\w*|offline|powered (?:off|down)|disconnected|(?<!read |access |login |auth |authentication |signup |registration )disabled|feature (?:is )?(?:off|not used)|not (?:in use|used|loaded|called)|only (?:uses|calls) (?:the )?safe|never (?:passes|calls|uses|reaches|loads))\b/i;
const VITAL = /\b(?:payments?|cardholder|billing|crown[- ]jewel|domain controller|active directory|identity provider|SSO|customer (?:data|database|records)|patient|PII|PHI|(?:mission|business)[- ]critical|(?:asset )?criticality(?: is)?[:=]? ?(?:very )?(?:high|critical|5|tier ?[01])|(?:high|critical)[- ](?:value|criticality)|tier[- ]?[01]\b|production database|core banking)\b/i;
const MINOR = /\b(?:dev(?:elopment)?|test(?:ing)?|staging|sandbox|QA|lab|kiosk|(?:asset )?criticality(?: is)?[:=]? ?low|low[- ](?:value|criticality)|non[- ]?production|non[- ]?critical|demo)\b/i;
const USED = /\b(?:(?:actively|being|known|currently|confirmed)[- ](?:being )?exploit(?:ed|ation)|exploited in the wild|active exploitation|(?:being )?used in (?:an? |the )?(?:\w+ )?(?:attacks?|campaigns?)|(?:in|on) (?:the )?(?:CISA(?:'s)? )?Known Exploited Vulnerabilities|in (?:the )?(?:CISA )?KEV|KEV[- ]listed|KEV: ?(?:yes|true|y)|on (?:the )?(?:CISA )?KEV)\b/i;
const UNUSED = /\b(?:not (?:listed )?(?:in |on )?(?:the )?(?:CISA(?:'s)? )?(?:KEV|Known Exploited Vulnerabilities)|KEV: ?(?:no|false|n)\b|no known exploit\w*|not (?:known to be |being )?(?:actively )?exploited|no (?:public )?exploit|no active exploit\w*|theoretical)\b/i;
const POC = /\b(?:public (?:exploit|PoC)|exploit (?:code )?(?:is )?(?:available|public|exists)|proof[- ]of[- ]concept|PoC|metasploit|weaponi[sz]ed)\b/i;
// the base score of a CVSS 3 vector, by the published formula
export function vectorScore(v) {
  const m = Object.fromEntries([...String(v).matchAll(/\b(AV|AC|PR|UI|S|C|I|A):([A-Z])\b/g)].map((x) => [x[1], x[2]])), open = m.S === 'C', w = { AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }, AC: { L: 0.77, H: 0.44 }, PR: { N: 0.85, L: open ? 0.68 : 0.62, H: open ? 0.5 : 0.27 }, UI: { N: 0.85, R: 0.62 }, C: { H: 0.56, L: 0.22, N: 0 } };
  const p = [w.AV[m.AV], w.AC[m.AC], w.PR[m.PR], w.UI[m.UI], w.C[m.C], w.C[m.I], w.C[m.A]]; if (p.some((x) => x == null) || !/^[UC]$/.test(m.S || '')) return null;
  const iss = 1 - (1 - p[4]) * (1 - p[5]) * (1 - p[6]), harm = open ? 7.52 * (iss - 0.029) - 3.25 * (iss - 0.02) ** 15 : 6.42 * iss, ease = 8.22 * p[0] * p[1] * p[2] * p[3]; if (harm <= 0) return 0;
  const x = Math.round(Math.min(open ? 1.08 * (harm + ease) : harm + ease, 10) * 1e5); return x % 1e4 === 0 ? x / 1e5 : (Math.floor(x / 1e4) + 1) / 10;
}
const VECTOR = /(?:\bCVSS(?:\s*v?3(?:\.\d)?)?\s+(?:base\s+)?(?:vector|string)(?:\s+string)?\s*[:=]?\s*)?\bCVSS:3\.[01]\/[A-Z:/]+/g;
const EXPLOITING = /\b(?:attackers?|criminals?|gangs?|groups?|hackers?|actors?|someone)\b[^.;?]{0,20}\b(?:are|is)\s+(?:already\s+|now\s+|actively\s+|currently\s+)?(?:exploiting|using|abusing)\b/i;
const NONE = { exposed: null, vital: null, used: null, poc: false, shut: false, cvss: null, epss: null };
export function facts(s) {
  const c = /\bCVSS(?:\s*v?[234](?:\.\d)?)?(?:\s+(?:base\s+)?score)?(?:\s*(?:of|is|:|=))?\s*(10(?:\.0)?|\d(?:\.\d)?)(?![\d.]*\d)/i.exec(s) || /\bscor(?:es|ed|e of|ing)\s+(?:it\s+)?(?:at\s+|a\s+)?(10\.0|\d\.\d)\b/i.exec(s) || /(?<![\d.])(10\.0|\d\.\d)\s*(?:CVSS|\/\s*10|\(?(?:critical|high|medium|low)\b)/i.exec(s) || /\b(?:critical|high|medium|low)\b[\s,:(]{0,3}(10\.0|\d\.\d)\b/i.exec(s);
  const e = /\bEPSS(?:\s+(?:score|probability))?(?:\s*(?:of|is|:|=))?\s*(\d+(?:\.\d+)?|\.\d+)\s*(%?)/i.exec(s), bare = s.replace(new RegExp(UNUSED, 'gi'), ' '), shut = SHUT.test(s);
  // a scanner export states it as a field: "internet_exposed=false", "Internet-facing: yes", "external exposure = no"
  const kv = /\b(?:internet|external(?:ly)?|public(?:ly)?)[_ -]?(?:exposed|facing|exposure|accessible|reachable)\b["']?\s*(?:[:=]|\bis\b)\s*["']?(true|yes|y|1|false|no|none|n|0)\b/i.exec(s), kvOpen = kv ? /^(?:true|yes|y|1)$/i.test(kv[1]) : null;
  const open = kv ? kvOpen : EXPOSED.test(s) && !NEG.test(s), inside = kv ? !kvOpen : !open && INSIDE.test(s), vital = VITAL.test(s), minor = MINOR.test(s);
  const u = /\b(\d[\d,]*)\s+(?:\w+\s+)?(?:users|people|customers|employees|staff|hosts|endpoints|assets|systems|servers|machines|devices|accounts)\b/i.exec(s);
  return { users: u ? +u[1].replace(/,/g, '') : null, exposed: inside || shut ? false : open ? true : null, vital: minor && !/\bcriticality\b/i.test(s) ? false : vital ? true : minor ? false : null, used: USED.test(bare) || EXPLOITING.test(bare) ? true : UNUSED.test(s) ? false : null, poc: POC.test(bare), shut, cvss: c ? +c[1] : null, epss: e ? (e[2] || +e[1] > 1 ? +e[1] / 100 : +e[1]) : null };
}
const clean = (x) => x.replace(/^[\s,;:.()–—-]+|[\s,;:(–—-]+$/g, '').replace(/^(?:and|then|also)\s+/i, '');
// the words that belong to one CVE: after it when the first one is followed by its own detail, otherwise the words before it
export function around(t, ids) {
  const at = [...t.matchAll(/\bCVE-\d{4}-\d{4,7}\b/gi)].map((m) => ({ id: m[0].toUpperCase(), i: m.index, e: m.index + m[0].length })), first = new Map(); for (const a of at) if (!first.has(a.id)) first.set(a.id, a);
  const list = [...first.values()].filter((a) => ids.includes(a.id)), out = new Map(); if (!list.length) return { own: out, shared: t };
  const next = (k) => (k + 1 < list.length ? list[k + 1].i : (() => { const m = /[?\n]|\.\s+(?=[A-Z])/.exec(t.slice(list[k].e)); return m ? list[k].e + m.index : t.length; })());
  const after = /^\s*(?:\(|\[|:|-|–|—|=|,?\s*(?:on|in|affect\w*|at|is|against|for|with|found|which|hits?|sits)\b|,\s*(?:CVSS|EPSS|internet|internal|public|production|KEV)\b)/i.test(t.slice(list[0].e, list[0].e + 40)), named = /\b(?:has|have|runs?|with|is affected by|carries|contains|vulnerable to|:|\()\s*$/i.test(t.slice(Math.max(0, list[0].i - 30), list[0].i)) && !/[:(]\s*$/.test(t.slice(0, list[0].i));
  list.forEach((a, k) => {
    if (list.length === 1) { out.set(a.id, t); return; }
    if (after || !named) { let s = t.slice(a.e, next(k)); const stop = /;|\n|\.\s+(?=[A-Z])/.exec(s); if (stop) s = s.slice(0, stop.index); out.set(a.id, s); }
    else { let s = t.slice(k ? list[k - 1].e : 0, a.i); const cut = Math.max(s.lastIndexOf(';'), s.lastIndexOf('\n'), s.search(/\.\s+[A-Z][^.]*$/)); if (cut >= 0) s = s.slice(cut + 1); out.set(a.id, s); }
  });
  const head = after || !named ? t.slice(0, list[0].i) : '', last = next(list.length - 1), tail = t.slice(last);
  return { own: out, shared: list.length === 1 ? '' : `${head} . ${tail}` };
}
// findings with no CVE number, each with its own figures: "A) SQL injection, CVSS 8.6, internet-facing; B) ..."
export function stated(t) {
  let parts = t.split(/(?:^|[\s:;,])(?:\(?(?:\d{1,2}|[A-Za-z])[.)]|[A-Z]:|\((?:\d{1,2}|[a-z])\)|(?:Finding|Vuln(?:erability)?|Issue)\s+#?(?:\d{1,2}|[A-Z])\b\s*[:=(-]?)\s+/).slice(1);
  const tag = [...t.matchAll(/(?:^|[\s:;,])(\(?(?:\d{1,2}|[A-Za-z])[.)]|[A-Z]:|\((?:\d{1,2}|[a-z])\)|(?:Finding|Vuln(?:erability)?|Issue)\s+#?(?:\d{1,2}|[A-Z])\b[:=(-]?)(?=\s)/g)].map((m) => m[1].replace(/[().#:=-]/g, '').trim());
  if (parts.length < 2) { const body = t.includes(':') ? t.slice(t.indexOf(':') + 1) : t; parts = body.split(/;|\n|\s+(?:vs\.?|versus)\s+/).filter((x) => /[A-Za-z]{3}/.test(x)); tag.length = 0; }
  if (parts.length < 2 && t.includes(':')) { const p = t.slice(t.indexOf(':') + 1).match(/[^,()]+\([^()]*\)/g); if (p?.length > 1) parts = p; }
  // "Two findings: a stored XSS with CVSS 4.8, and a remote code execution on a server that is powered off"
  if (parts.length < 2 && t.includes(':') && /\b(?:two|three|four|five|[2-5])\s+(?:\w+\s+)?(?:findings|issues|vulnerabilities|flaws|bugs|items|problems|alerts)\b/i.test(t.slice(0, t.indexOf(':')))) { const p = t.slice(t.indexOf(':') + 1).split(/,\s*(?:and|then)\s+(?=(?:an?|the|one|another)\b)|\s+and\s+(?=(?:an?|another)\s+(?:\w+\s+){0,4}(?:on|in)\b)/i).map((x) => x.replace(/\s+with\s+(?:an?\s+|the\s+)?(?:vector|(?:base\s+)?score)(?:\s+of)?\s+(?=CVSS)/i, ', ')); if (p.length > 1) parts = p; }
  if (parts.length < 2) { const p = t.split(/\s+(?:or|vs\.?|versus|against|and)\s+(?=(?:an?|the|one|another)?\s*(?:\w+\s+){0,3}(?:with|at|has|having|scor\w+|rated|CVSS)\b)/i); if (p.length > 1 && p.every((x) => facts(x).cvss != null)) parts = p; }
  const items = parts.map((p, k) => { const s = p.replace(/[.?]\s+(?:Which|What|Rank|Prioriti|How|Order|Give)\b.*$/is, ''), f = facts(s); return { ...f, tag: tag[k] || null, name: clean(s.split(/\s*[,(]|\s+[–—-]\s+|\bCVSS\b|:\s/i).map(clean).find((x) => /[A-Za-z]{2}/.test(x)) || '').slice(0, 90) }; }).map((x, k) => { if (!/^(?:has|is|with|scores?|rated|at)$|\b(?:with|has|at)$|\b(?:which|what)\b/i.test(x.name)) return x; const on = /\b(?:on|in|at)\s+((?:an?|the|our)\s+[^,.;()]{3,60})/i.exec(parts[k])?.[1]; return { ...x, name: on ? `on ${on.trim()}` : x.cvss != null ? `the CVSS ${x.cvss.toFixed(1)} flaw` : x.name }; }).filter((x) => x.name);
  return items.length > 1 && items.filter((x) => x.cvss != null || x.used != null || x.epss != null || x.exposed != null).length >= 2 ? items.slice(0, 40) : null;
}

// two or more findings told in sentences, each with its own score: "our wiki has a flaw (CVSS 9.8). It is internal. Meanwhile the shop has ..."
export function told(t) {
  const at = [...t.matchAll(/\bCVSS\b[^;.?!]{0,12}?(?:10(?:\.0)?|\d\.\d)\b/gi)].map((m) => m.index); if (at.length < 2 || at.length > 12) return null;
  const cuts = [0]; for (let i = 1; i < at.length; i++) { const s = t.slice(at[i - 1], at[i]), b = [...s.matchAll(/[.;!?]\s+(?=[A-Z])|,?\s+(?:but|while|whereas|and|or|versus|vs\.?)\s+(?=(?:we|our|the|an?|another|(?:finding|issue|flaw|bug|vulnerability)\s+(?:[A-Z]|\d{1,2}))\b)|,\s*(?:and\s+)?(?=(?:one|another|the other)\s+(?:is\s+)?(?:in|on)\b)|\bmeanwhile\b/gi)]; if (!b.length) return null; const first = b.filter((x) => /[.;!?]/.test(x[0])).at(-1) || b[0]; cuts.push(at[i - 1] + first.index + (/^[.;!?]/.test(first[0]) ? 1 : 0)); }
  const segs = cuts.map((c, i) => t.slice(c, cuts[i + 1] ?? t.length)), ORD = ['first', 'second', 'third', 'fourth'], end = /[.!?]\s+(?=The\s+(?:first|former)\b)/i.exec(segs.at(-1)), tail = end ? segs.at(-1).slice(end.index + 1) : ''; if (end) segs[segs.length - 1] = segs.at(-1).slice(0, end.index);
  const own = (k) => (tail ? tail.split(/[,;.]\s+(?=(?:and\s+|while\s+|but\s+)?the\s+(?:first|second|third|fourth|former|latter)\b)/i).filter((x) => new RegExp(`\\bthe\\s+(?:${ORD[k]}${k === 0 ? '|former' : k === 1 && segs.length === 2 ? '|latter' : ''})\\b`, 'i').test(x)).join(' . ') : '');
  // a closing sentence that names another finding ("The shop flaw is being exploited") belongs to that finding, not to the last one
  const COMMON = /^(?:flaw|flaws|vulnerability|vulnerabilities|issue|finding|bug|system|server|service|cvss|score|scored|with|that|this|have|which|first|exploit\w*|active\w*|attack\w*|being|used|known|critical|high|medium|internal|internet|public|facing|only|from|into|also|been|there|they|what|should|listed|catalogue)$/, words = (s) => new Set((s.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || []).filter((w) => w === 'api' || w === 'vpn' || (w.length > 3 && !COMMON.test(w)))), lastCut = segs.at(-1).search(/\bCVSS\b/i), parts = segs.at(-1).slice(lastCut).split(/(?<=[.!?])\s+(?=[A-Z])/).flatMap((x, i) => (i ? x.split(/[,;]\s+(?:and\s+|but\s+|while\s+)?(?=(?:the|our)\s)/i) : [x])), extra = segs.map(() => '');
  segs[segs.length - 1] = segs.at(-1).slice(0, lastCut) + parts[0]; const known = segs.map(words);
  for (const p of parts.slice(1)) { const w = words(p), hit = known.map((h, i) => [...w].some((x) => h.has(x) && known.every((o, j) => j === i || !o.has(x)))), on = hit.flatMap((x, i) => (x ? [i] : [])), all = /\b(?:both|neither|none of them|all of them)\b/i.test(p); if (all) extra.forEach((_, i) => { extra[i] += ` ${p}`; }); else extra[on.length === 1 ? on[0] : segs.length - 1] += ` ${p}`; }
  const items = segs.map((raw0, k) => { const raw = raw0 + extra[k], s = raw.replace(/[.?!]\s+(?:Which|What|Rank|Prioriti|How|Order|Give|Build)\b.*$/is, ''), f = facts(`${s} . ${own(k)}`), head = s.slice(0, s.search(/\bCVSS\b/i)), on = [...head.matchAll(/\b(?:in|on)\s+(?:the|our|an?)\s+([\w '’-]{3,60}?)\s*(?=[(,]|$|\s(?:scored|scores|rated|has|with|at)\b)/gi)].at(-1)?.[1], subject = /\b(?:our|the|an?)\s+([\w '’-]{3,60}?)\s+(?:has|have|uses?|runs?|had|contains?|carries|is)\b/i.exec(head)?.[1]; return { ...f, tag: null, name: clean(on || subject || /\b(?:finding|issue|flaw|bug|vulnerability)\s+(?:[A-Z]|\d{1,2})\b/i.exec(head)?.[0] || /^CVSS\b[^;,.?!]{0,12}?\d+\.\d\)?\s+(?:[\w-]+\s+){0,2}?(?:in|on|affecting)\s+(?:the|our|an?)\s+([\w '’-]{3,60}?)\s*(?=[(,.;?]|\s(?:and|or|while|but|with|that|which|is|has)\b|$)/i.exec(s.slice(head.length))?.[1] || `the CVSS ${f.cvss?.toFixed(1)} flaw`) }; });
  return items.every((x) => x.cvss != null) && new Set(items.map((x) => x.name.toLowerCase())).size === items.length ? items : null;
}

// ---- a rule that the question brings is followed as written, before our own
const LEVEL = { critical: [9, 11], high: [7, 9], medium: [4, 7], low: [0, 4] };
// "CISA KEV 1 day; otherwise EPSS 20% or more 7 days; otherwise CVSS 7.0 or more 14 days; the rest 28 days"
export function deadlines(t) {
  const body = t.replace(/\bCVE-\d{4}-\d{4,7}\b(?:\s*\([^)]*\))?/gi, ' ').replace(/\.\s+(?=[A-Z])/g, '; '), out = [];
  for (const c of body.split(/;|\n|,\s*(?=(?:and\s+)?(?:otherwise|then|else|the rest|all|any|every|if|EPSS|CVSS|KEV|critical|high|medium|low)\b)|\botherwise\b/i)) {
    const d = /\b(\d+)\s*-?\s*(?:calendar |business |working )?(hour|day|week|month)s?\b/i.exec(c); if (!d) continue; const n = (k) => { const m = new RegExp(`\\b${k}\\b\\D{0,24}?(\\d+(?:\\.\\d+)?)\\s*(%?)`, 'i').exec(c); return m && m.index + m[0].length <= (d.index > m.index ? d.index : Infinity) ? m : null; }, x = { say: `${d[1]} ${d[2].toLowerCase()}${+d[1] === 1 ? '' : 's'}`, over: /\b(?:above|over|greater than|more than|exceed\w*)\s+\d|>\s*\d/i.test(c) };
    if (/\b(?:KEV|known[- ]exploited|exploited|active(?:ly)? exploit\w*)\b/i.test(c) && !/\bnot\b[^;]{0,15}\b(?:KEV|exploited)\b/i.test(c)) x.kev = true; const e = n('EPSS'), v = n('CVSS'); if (e) x.epss = e[2] || +e[1] > 1 ? +e[1] / 100 : +e[1]; if (v && +v[1] <= 10) x.cvss = +v[1];
    const l = !x.cvss && /\b(critical|high|medium|low)\b/i.exec(c); if (l && !x.kev && !x.epss) x.level = l[1].toLowerCase(); if (/\binternet[- ]facing\b/i.test(c)) x.exposed = true; if (/\b(?:the rest|others?|everything else|all else|anything else|remaining|remainder)\b/i.test(c) && !x.kev && x.epss == null && x.cvss == null && !x.level) x.rest = true;
    if (x.kev || x.epss != null || x.cvss != null || x.level || x.exposed || x.rest) out.push(x);
  }
  return out.length > 1 ? out : null;
}
const held = (x, f) => (!x.kev || f.isUsed) && (x.epss == null || f.vEpss != null && (x.over ? f.vEpss > x.epss : f.vEpss >= x.epss - 1e-9)) && (x.cvss == null || f.vCvss != null && (x.over ? f.vCvss > x.cvss : f.vCvss >= x.cvss)) && (!x.level || f.vCvss != null && f.vCvss >= LEVEL[x.level][0] && f.vCvss < LEVEL[x.level][1]) && (!x.exposed || f.exposed === true);
const met = (x, f) => (x.rest ? 'none of the earlier conditions holds' : [x.kev && 'known exploited', x.epss != null && `EPSS ${(f.vEpss * 100).toFixed(2).replace(/\.?0+$/, '')}%, ${x.over ? 'over' : 'at least'} ${+(x.epss * 100).toFixed(2)}%`, x.cvss != null && `CVSS ${f.vCvss.toFixed(1)}, ${x.over ? 'over' : 'at least'} ${x.cvss.toFixed(1)}`, x.level && `CVSS ${f.vCvss.toFixed(1)}, ${x.level}`, x.exposed && 'internet-facing'].filter(Boolean).join(' and '));
const KEYS = [['kev', /\b(?:KEV|known[- ](?:to be )?exploit\w*|exploited|exploitation|exploits?)\b/i, 'known exploitation', (f) => +f.isUsed], ['users', /\b(?:user|people|customer|host|asset|system|employee)s?\s+(?:count|numbers?)\b|\bnumber of (?:users|people|customers|hosts|assets|systems|employees)\b|\b(?:most|more) (?:users|people|customers|hosts|systems)\b/i, 'the count given for each', (f) => f.users], ['epss', /\bEPSS\b/i, 'EPSS', (f) => f.vEpss], ['cvss', /\b(?:CVSS|severity|(?:base )?scores?)\b/i, 'CVSS', (f) => f.vCvss], ['exposed', /\b(?:internet[- ]facing|exposure|exposed)\b/i, 'internet exposure', (f) => (f.exposed === true ? 2 : f.exposed === false ? 0 : 1)]];
// "known exploited first, then highest CVSS", "exploited bugs come before the others, and user count, not score, settles each group"
export function givenOrder(t) {
  for (const s of t.replace(/\bCVE-\d{4}-\d{4,7}\b/gi, ' ').split(/(?<=[.;?!])\s+|\n|\bpolicy\s*:/i)) {
    if (!/\bfirst\b[^.]*\bthen\b|\bthen\s+(?:by\s+)?(?:the\s+)?(?:highest|higher|most|largest|biggest|by|on)\b|\bcomes? before\b|\bgoes? before\b|\bsettles?\b|\bties?\b[^.]*\b(?:by|on|broken)\b|\bin that order\b/i.test(s)) continue;
    const x = s.replace(/\b(?:not|never|ignore|ignoring|regardless of|rather than|instead of)\s+(?:by\s+)?(?:the\s+)?(?:\w+\s+)?(?:CVSS|EPSS|severity|scores?|KEV|users?)\b/gi, ' '), ks = KEYS.map(([k, re, say, get]) => ({ k, say, get, at: x.search(re) })).filter((y) => y.at >= 0).sort((a, b) => a.at - b.at); if (ks.length) return ks;
  }
  return null;
}

// ---- the rule: how likely it is to be used against you, how bad it is, and what it sits on
export function weigh(f) {
  const likely = f.kev || f.used === true ? 1 : Math.min(0.9, (f.epss == null && f.used !== false ? 0.45 : 0.22 + 0.6 * (f.epss ?? 0.02)) + (f.poc ? 0.15 : 0)), harm = 0.1 + 0.09 * (f.cvss ?? 5), seen = f.shut ? 0.25 : f.exposed === true ? 1 : f.exposed === false ? 0.6 : 0.85, worth = f.vital === true ? 1 : f.vital === false ? 0.6 : 0.85;
  return likely * harm * seen * worth + (f.kev?.ransom ? 0.01 : 0);
}
const when = (f) => { const u = f.kev || f.used === true; if (f.score >= 0.5 || u && f.exposed !== false && f.vital !== false && !f.shut) return 'fix now'; if ((f.cvss ?? 0) >= 9 && f.exposed === true && !f.shut) return 'fix now';
  if (u || f.score >= 0.28 || !f.shut && ((f.cvss ?? 0) >= 9 && f.exposed !== false || (f.cvss ?? 0) >= 7 && f.exposed === true)) return 'fix this week'; return f.score >= 0.14 || (f.cvss ?? 0) >= 9 ? 'next patch cycle' : 'scheduled backlog'; };
const why = (f) => [
  f.cvss != null ? `CVSS ${f.version && f.version !== '3.1' ? `v${f.version} ` : ''}${f.cvss.toFixed(1)} ${band(f.cvss)}${f.by === 'NVD' ? ' (NVD)' : f.by ? ` (${/@|^[0-9a-f-]{30,}$/.test(f.by) ? `scored by ${scorer(f.by)}, not NVD` : f.by})` : ' as stated'}${f.said != null && f.said !== f.cvss ? `, not the ${f.said} in the question` : ''}` : f.id ? 'no CVSS score published' : 'no CVSS score given',
  f.kev ? `exploited in the wild: in CISA KEV since ${f.kev.added}${f.kev.ransom ? ', used by ransomware' : ''}` : f.used === true ? 'actively exploited as stated' : f.id && f.kevRead ? 'not in CISA KEV' : f.used === false ? 'no known exploitation as stated' : null,
  f.epss != null ? `EPSS ${pct(f.epss)}${f.id ? '' : ' as stated'}` : null, f.poc && !f.kev ? 'exploit code public as stated' : null,
  f.shut ? 'stated as not reachable or not in use' : f.exposed === true ? 'internet-facing' : f.exposed === false ? 'internal only' : null, f.vital === true ? 'critical asset' : f.vital === false ? 'lower-value asset' : null,
].filter(Boolean).join('; ');
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const RULE = [
  [/\bKEV\b[^?]*\b(?:higher|CVSS|versus|vs|over|before)\b|\bCVSS\b[^?]*\b(?:KEV|EPSS|exploit)/i, 'Known exploitation comes before a higher CVSS score. CVSS says how bad a flaw would be; CISA KEV says it is already being used, and EPSS gives the chance of use in the next 30 days. So a KEV entry at CVSS 7.5 on an internet-facing system is fixed before a 9.8 with no known use and a low EPSS. Within the same level of exploitation, exposure and the value of the asset decide, then CVSS.'],
  [/\b(?:how (?:should|do|would)|what (?:order|criteria|factors)|best way)\b/i, 'Order them by: 1. known exploitation (in CISA KEV, ransomware use first); 2. exposure, internet-facing before internal; 3. the value of the asset; 4. the chance of exploitation (EPSS); 5. severity (CVSS). A flaw that is not reachable goes down the list, and a fix date follows from the level: now, this week, the next patch cycle, or the backlog.'],
];

// "Which Scope value do I pick when it depends on the deployment?": how one CVSS v3.1 base metric is chosen, in the words
// of the specification (first.org/cvss/v3.1/specification-document), with the effect on the score worked out by the formula.
const WORST = 'The base score describes the flaw itself, not one installation: the specification says it "assumes the reasonable worst case impact across different deployed environments".';
const METRIC = [
  [/\bscope\b/i, 'Scope', (t) => { const a = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', b = a.replace('S:U', 'S:C'), reach = /\b(?:XXE|XML external|SSRF|server[- ]side request|port[- ]?scan\w*|internal (?:hosts?|network|services?))\b/i.test(t);
    return `WHEN IT DEPENDS ON THE DEPLOYMENT, SCORE THE REASONABLE WORST CASE: Scope Changed (S:C) if a plausible deployment lets the flaw reach something the vulnerable component does not govern. Scope is Changed when the impacted component sits under a different security authority from the vulnerable one, and Unchanged (S:U) when both are governed by the same authority; a component that serves only the vulnerable one, such as a database used by that application alone, counts as inside its scope. ${WORST} So the base vector takes S:C, and each installation where everything reachable is under the same authority corrects it with the environmental metric Modified Scope (MS:U).${reach ? ' Here the vulnerable component is the application that parses the XML, and what is harmed is the other hosts and ports it can be made to reach: those are not under the application\'s authority, so this is commonly scored S:C. If all it can reach is its own host and data, S:U is right.' : ''} What the choice changes: with S:C the impact is worked out by another formula, Privileges Required weighs less (Low 0.68 in place of 0.62, High 0.50 in place of 0.27) and the result is multiplied by 1.08, capped at 10. For a flaw reachable over the network with no privileges and no user action that leaks a little information, ${a} is ${vectorScore(a).toFixed(1)} and ${b} is ${vectorScore(b).toFixed(1)}. Put the reasoning beside the vector, so a reader can see why the value was chosen.`; }],
  [/\battack[- ]vector\b|\bAV\b(?=\s*(?:metric|value|:))/i, 'Attack Vector', () => `ATTACK VECTOR IS CHOSEN BY HOW FAR AWAY THE ATTACKER CAN BE. Network (AV:N): the flaw is reached through the network stack and can be used from across routers, the internet included. Adjacent (AV:A): only from the same physical or logical network, such as the local subnet, Bluetooth or an administrative zone. Local (AV:L): not through the network stack, but by reading, writing or running something on the system: at the console, in a remote shell such as SSH, or by getting a user to open a crafted file. Physical (AV:P): the attacker has to touch the device. ${WORST} So where it depends on how the product is installed, take the farthest position a plausible deployment allows, and correct one installation with Modified Attack Vector (MAV).`],
  [/\battack[- ]complexity\b|\bAC\b(?=\s*(?:metric|value|:))/i, 'Attack Complexity', () => `ATTACK COMPLEXITY IS HIGH ONLY WHEN SUCCESS DEPENDS ON CONDITIONS THE ATTACKER DOES NOT CONTROL. Low (AC:L): no special conditions; the attack works every time against the vulnerable component. High (AC:H): the attacker first has to learn something about the target's settings, prepare the target, win a race, or sit on the network path between the target and what it talks to. The need for a user to act is not counted here: that is User Interaction. ${WORST} One installation is corrected with Modified Attack Complexity (MAC).`],
  [/\bprivileges?[- ]required\b|\bPR\b(?=\s*(?:metric|value|:))/i, 'Privileges Required', () => `PRIVILEGES REQUIRED IS WHAT THE ATTACKER MUST HOLD BEFORE THE ATTACK. None (PR:N): no account or access is needed. Low (PR:L): an ordinary user's rights, which reach only what that user owns or non-sensitive settings. High (PR:H): administrator-like control over the vulnerable component. Rights gained through the attack itself are not counted. When Scope is Changed the same values weigh less against the score (Low 0.68 in place of 0.62, High 0.50 in place of 0.27). ${WORST} One installation is corrected with Modified Privileges Required (MPR).`],
  [/\buser[- ]interaction\b|\bUI\b(?=\s*(?:metric|value|:))/i, 'User Interaction', () => `USER INTERACTION IS REQUIRED ONLY WHEN SOMEONE OTHER THAN THE ATTACKER HAS TO ACT. None (UI:N): the flaw can be used with no action by any user. Required (UI:R): a user must do something first, such as open a file, follow a link or install something. An attacker using their own account is not user interaction: that is Privileges Required. ${WORST} One installation is corrected with Modified User Interaction (MUI).`],
];
export function metricQuestion(t) {
  const s = String(t || ''); if (!/\bCVSS\b/i.test(s) || /\bCVE-\d{4}-\d{3,}\b/i.test(s) || /\bCVSS:3\.[01]\/AV:/i.test(s)) return null;
  if (!/\b(?:how\s+(?:should|do|would|to)|which|what|should\s+(?:i|we|it)|decid\w+|choos\w+|pick\w*|select\w*|common\s+practice|correct\s+value|meaning|defin\w+|differ\w+|when\s+(?:is|does|should))\b/i.test(s)) return null;
  const m = METRIC.find(([re]) => re.test(s)); return m ? m[2](s) : null;
}
export async function answerTriage(q, { fetchRecords = records, fetchKev = loadKev, fetchFlaws = flawsIn, now = new Date() } = {}) {
  let worked = false; const t = String(q.question || q.query || q.prompt || '').replace(/[\u2010-\u2015](?=\d)/g, '-').replace(/\r/g, '').slice(0, 12000).replace(VECTOR, (v) => { const x = vectorScore(v); if (x == null) return v; worked = true; return `CVSS ${x.toFixed(1)}`; }), sent = String(Array.isArray(q.cve_id) ? q.cve_id.join(',') : q.cve_id || ''), found = (x) => (x.match(/\bCVE-\d{4}-\d{4,7}\b/gi) || []).map((i) => i.toUpperCase());
  const nick = Object.entries(NICK).filter(([n]) => new RegExp(`\\b${n}\\b`, 'i').test(t)), inQ = found(t), named = nick.map(([, i]) => i).filter((i) => !inQ.includes(i)),
    // numbers sent beside a question that describes its own scored findings and names no CVE are not those findings
    apart = !inQ.length && !named.length && !!found(sent).length && !!(told(t) || stated(t)?.filter((x) => x.cvss != null).length > 1), given = apart ? '' : sent, ids = [...new Set([...inQ, ...named, ...found(given)])], base = { checked_at: `${now.toISOString().slice(0, 19)}Z` };
  // a scan that names a package and its version but no CVE number: the open flaws of that version are looked up, of the kind named
  let scan = ''; if (!ids.length && !stated(t)) { const pk = packagesIn(t); if (pk.length === 1) { const p = pk[0], f = await fetchFlaws(p).catch(() => null), kind = (/\b(prototype pollution|code injection|command injection|sql injection|path traversal|directory traversal|cross-site scripting|XSS|SSRF|ReDoS|regular expression|denial of service|deserialization|open redirect|remote code execution|RCE)\b/i.exec(t) || [])[1], cve = (f || []).filter((x) => /^CVE-/.test(x.id)), of = kind ? cve.filter((x) => x.title.toLowerCase().includes(kind.toLowerCase())) : cve, name = `${p.name} ${p.version}`;
    if (f && !of.length) return { cve_id: null, cvss_base_score: null, first: null, order: [], findings: [], ...base, status: 'not_confirmed', answer: `NOT CONFIRMED: OSV lists no ${kind ? `${kind.toLowerCase()} ` : ''}flaw with a CVE number for ${name}${cve.length ? `, only ${cve.map((x) => `${x.id} (${x.title})`).slice(0, 5).join('; ')}` : ''}. Ask the scanner for the CVE number behind the report before spending time on it.` };
    if (of.length) { ids.push(...of.slice(0, 10).map((x) => x.id)); scan = ` The question gives no CVE number: ${of.map((x) => `${x.id} (${x.title}${x.fixed ? `, fixed in ${x.fixed}` : ''})`).slice(0, 5).join('; ')} is what OSV lists for ${name}${kind ? ` as ${kind.toLowerCase()}` : ''}.${of.length < cve.length ? ` It also lists ${cve.filter((x) => !of.includes(x)).map((x) => `${x.id} (${x.title})`).slice(0, 4).join('; ')}, which the question does not mention.` : ''}`; } } }
  const blank = { cve_id: null, cvss_base_score: null, first: null, order: [], findings: [], ...base };
  let list = [], miss = [], kevDay = null, over = 0;
  if (ids.length) {
    if (ids.length > 60) { over = ids.length - 60; ids.length = 60; }
    const [{ out, miss: m }, k] = await Promise.all([fetchRecords(ids), fetchKev().catch(() => null)]); miss = m; kevDay = k?.day || null;
    if (!out.size && miss.some((x) => x.why !== 'no such record')) throw new Error('no vulnerability source answered');
    let u = t; for (const [n, i] of nick) if (named.includes(i)) u = u.replace(new RegExp(`\\b${n}\\b`, 'i'), i);
    const { own, shared } = around(u, ids), all = facts(shared.replace(/\b(?:by|using|considering|based on|given)\b[^.?:]*\b(?:exploit\w*|CVSS|EPSS|KEV|critical\w*|exposure)\b[^.?:]*/gi, ' '));
    const noKev = /\b(?:no(?:ne| item| CVE| finding)?|neither)\b[^.;]{0,40}\b(?:in|on|listed)\b[^.;]{0,20}\bKEV\b/i.test(shared);
    for (const i of ids) {
      const r = out.get(i); if (!r) continue; const f = own.has(i) ? facts(own.get(i)) : NONE;
      if (r.state === 'rejected') { miss.push({ id: i, why: 'the record was rejected or withdrawn' }); continue; }
      list.push({ ...r, users: f.users ?? null, vCvss: f.cvss ?? r.cvss, vEpss: f.epss ?? r.epss, isUsed: f.used ?? (noKev ? false : !!k?.of[i]), tag: null, name: i, kev: k?.of[i] || null, kevRead: !!k, used: f.used === true ? true : null, poc: f.poc, shut: f.shut || all.shut, exposed: f.exposed ?? all.exposed, vital: f.vital ?? all.vital, said: f.cvss, cvss: r.cvss ?? f.cvss, epss: r.epss, nick: ((n) => (n ? new RegExp(`\\b${n}\\b`, 'i').exec(t)[0] : null))(nick.find(([, x]) => x === i)?.[0]) });
    }
  } else { const flat = /\b(?:KEV entry|in general|as a rule)\b/i.test(t), by0 = flat ? null : stated(t), s = flat ? null : /(?:^|[\s:;,])(?:\(?(?:\d{1,2}|[A-Za-z])[.)]|[A-Z]:|Finding\b)\s/.test(t) && by0 ? by0 : told(t) || by0; if (s) { const lead = facts(t.slice(0, Math.max(0, t.indexOf(':')))); list = s.map((x) => ({ ...x, vCvss: x.cvss, vEpss: x.epss, isUsed: x.used === true, kev: null, exposed: x.exposed ?? lead.exposed, vital: x.vital ?? lead.vital })); } }
  // one vector and nothing else: its base score, what its letters say, and how soon to act
  if (!list.length && !ids.length) { const vs = [...String(q.question || q.query || q.prompt || '').matchAll(/\bCVSS:3\.[01]\/[A-Z:/]+/g)].map((m) => m[0].replace(/[/:]+$/, '')), sc = vs.length === 1 ? vectorScore(vs[0]) : null;
    if (sc != null) { const f = { ...facts(t), cvss: sc }, it = { ...f, tag: null, name: 'this finding', vCvss: sc, vEpss: f.epss, isUsed: f.used === true, kev: null }; it.score = weigh(it); const act = when(it), m = Object.fromEntries([...vs[0].matchAll(/\b(AV|AC|PR|UI|S|C|I|A):([A-Z])\b/g)].map((x) => [x[1], x[2]])), lvl = { H: 'high', L: 'low', N: 'none' };
      const says = [{ N: 'reachable over the network', A: 'reachable from the neighbouring network only', L: 'needs local access', P: 'needs physical access' }[m.AV], { L: 'low attack complexity', H: 'high attack complexity' }[m.AC], { N: 'no privileges needed', L: 'low privileges needed', H: 'high privileges needed' }[m.PR], { N: 'no action by a user', R: 'a user has to act' }[m.UI], m.S === 'C' ? 'scope changed, so the harm reaches beyond the flawed component' : 'scope unchanged', `impact on confidentiality ${lvl[m.C]}, integrity ${lvl[m.I]}, availability ${lvl[m.A]}`].join('; ');
      const soon = { 'fix now': 'fix it now, within a day or two', 'fix this week': 'fix it this week, and now if the system faces the internet', 'next patch cycle': 'fix it in the next patch cycle', 'scheduled backlog': 'put it on the scheduled backlog' }[act];
      return { ...blank, cvss_base_score: sc, first: 'this finding', order: ['this finding'], findings: [{ rank: 1, finding: 'this finding', cvss_base_score: sc, cvss_vector: vs[0], known_exploited: f.used, epss: f.epss ?? null, action: act }], status: 'assessed', answer: `CVSS ${sc.toFixed(1)}, ${band(sc).toUpperCase()}: ${soon}. The vector ${vs[0]} works out to a base score of ${sc.toFixed(1)} by the published CVSS ${vs[0].slice(5, 8)} formula: ${says}.${f.used === true ? ' It is stated as already exploited, which puts it first.' : ''}${f.shut ? ' The system is stated as not reachable or not in use, which moves it down.' : f.exposed === true ? ' It is on an internet-facing system, which moves it up.' : f.exposed === false ? ' It is on an internal system, which moves it down.' : ''} The base score says how bad the flaw would be, not how likely it is to be used: with its CVE number, CISA KEV and EPSS would show that. Worked out from the vector in the question; no public record was looked up.` }; } }
  const gone = miss.length ? ` Not ranked: ${miss.map((x) => `${x.id} (${x.why})`).join(', ')}.` : '';
  if (!list.length) {
    if (ids.length) return { ...blank, cve_id: ids[0], status: 'not_found', answer: `NOT RANKED:${gone.replace(' Not ranked:', '')} Check the number; no score is guessed.` };
    const how = metricQuestion(t); if (how) return { ...blank, status: 'explained', answer: how };
    const r = RULE.find(([re]) => re.test(t)); if (r && !/\b(?:these|following|attached|below)\b/i.test(t)) return { ...blank, status: 'explained', answer: r[1] };
    return { ...blank, status: 'findings_missing', answer: `NOT RANKED: the question names no CVE number and gives no findings with figures, so there is nothing to put in order. ${RULE[1][1]} Send the CVE numbers, or each finding with its CVSS score, whether it is exploited, and the system it is on.` };
  }
  for (const f of list) f.score = weigh(f);
  const days = list.length && deadlines(t), ord = givenOrder(t), usable = ord && ord.every((x) => list.every((f) => x.get(f) != null)) ? ord : null; if (days) for (const f of list) { f.rule = days.find((x) => x.rest || held(x, f)); }
  const product = /\bCVSS(?:\s+(?:base\s+)?score)?\s*(?:multiplied by|times|×|x|\*)\s*(?:the\s+|its\s+)?EPSS\b|\bEPSS(?:\s+(?:score|probability))?\s*(?:multiplied by|times|×|x|\*)\s*(?:the\s+|its\s+)?CVSS\b/i.test(t) && list.every((f) => f.vCvss != null && f.vEpss != null), prod = (f) => f.vCvss * f.vEpss;
  const only = product ? 'CVSS × EPSS' : /\b(?:rank|sort|order|prioriti[sz]e)\w*\b[^.?]*\b(?:strictly |purely |only |solely )?by (?:their |the )?(?:NVD )?(CVSS|EPSS)\b(?![^.?]*\b(?:and|then|,|KEV|exploit\w*|asset|exposure)\b)/i.exec(t)?.[1]?.toUpperCase(), by = product ? prod : only === 'CVSS' ? (f) => f.cvss ?? -1 : only === 'EPSS' ? (f) => f.epss ?? -1 : (f) => f.score;
  list.sort((a, b) => by(b) - by(a) || b.score - a.score || (b.epss ?? 0) - (a.epss ?? 0)); if (usable && !only) list.sort((a, b) => { for (const x of usable) { const d = x.get(b) - x.get(a); if (d) return d; } return b.score - a.score; });
  const inDays = (x) => { const m = /^(\d+) (\w+?)s?$/.exec(x.say); return +m[1] * { hour: 1 / 24, day: 1, week: 7, month: 30 }[m[2]]; }; if (days && !usable && !only) list.sort((a, b) => (a.rule ? inDays(a.rule) : 1e9) - (b.rule ? inDays(b.rule) : 1e9) || b.score - a.score);
  for (const f of list) f.do = days ? f.rule ? `${f.rule.say} (${met(f.rule, f)})` : 'no deadline in the policy fits' : when(f);
  const call = (f) => `${f.tag ? `${f.tag}: ` : ''}${f.name}${f.nick ? ` (${f.nick})` : ''}`, what = (f) => (f.kev?.name ? `, ${f.kev.name}` : f.text ? `, ${f.text.length > 90 ? `${f.text.slice(0, 90).replace(/\s\S*$/, '')}…` : f.text}` : '');
  const lim = /\b(?:only|just|top|first|capacity (?:for|to \w+)|can (?:only )?(?:patch|fix|remediate|do))\s+(?:patch |fix |remediate |do )?(one|two|three|four|five|six|\d{1,2})\b/i.exec(t), n = lim ? WORDS[lim[1].toLowerCase()] || +lim[1] : 0;
  const one = list.length === 1, f0 = list[0], sources = f0.id ? ` Read ${new Date(Math.min(+now, ...list.map((f) => f.at || +now))).toISOString().slice(0, 10)}: NVD for CVSS, CISA KEV${kevDay ? ` (catalogue of ${kevDay})` : ' (NOT readable now, so exploitation is not confirmed)'}, FIRST EPSS${list.some((f) => f.epssRead === false) ? ' (NOT readable now)' : ''}.` : ` The figures are the ones given in the question${worked ? ', with each CVSS score worked out from its vector' : ''}; no public record was looked up.`;
  const same = !usable && !days && list.length > 1 && list.every((f) => f.exposed == null && f.vital == null), off = list.filter((f) => f.shut && !f.id), hint = `${same ? ' The question does not say what each one sits on: an internal or unused system moves down, an internet-facing or critical one moves up.' : ''}${off.length && list.length > 1 ? ` No. ${off.map((f) => list.indexOf(f) + 1).join(' and ')} cannot be reached while it is off or cut off, so it waits, but it has to be fixed before it is switched back on or reconnected.` : ''}`;
  const due = f0.kev && one ? ` CISA's fix date for US agencies ${f0.kev.due < base.checked_at.slice(0, 10) ? 'was' : 'is'} ${f0.kev.due}.` : '';
  const kevs = list.filter((f) => f.kev || f.used), high = list.filter((f) => !(f.kev || f.used) && (f.cvss ?? 0) > Math.min(...kevs.map((x) => x.cvss ?? 10))), turn = !only && !usable && !days && kevs.length && high.length && list.indexOf(kevs[0]) < list.indexOf(high[0]) ? ` ${call(kevs[0])} goes before ${call(high[0])} although its CVSS is ${kevs[0].cvss === high[0].cvss ? 'no higher' : (kevs[0].cvss ?? 0) < high[0].cvss ? 'lower' : 'not the reason'}, because it is already being exploited.` : '';
  const answer = one
    ? `${days ? `${f0.do}`.replace(/^\w/, (x) => x.toUpperCase()) : f0.do.toUpperCase()}: ${call(f0)}${f0.kev?.name || !f0.text ? what(f0).replace(/[.…]+$/, '') : ''}. ${why(f0)}.${due}${f0.vector ? ` Vector ${f0.vector}.` : ''}${f0.text ? ` What it is: ${f0.text.length > 260 ? `${f0.text.slice(0, 260).replace(/\s\S*$/, '')}…` : f0.text}` : ''}${gone}${sources}`
    : `${days ? `BY THE POLICY GIVEN: ${list.map((f) => `${call(f)} ${f.do}`).join('; ')}. ` : ''}${/\bP0\b/.test(t) ? 'P0' : 'FIRST'}: ${call(f0)}. ${only ? `Order by ${only} as asked` : usable ? `Order by the rule given (${usable.map((x) => x.say).join(', then ')})` : 'Order'}: ${list.map((f, k) => `${k + 1}. ${call(f)}${list.length <= 15 ? what(f) : ''}: ${f.users != null ? `count given: ${f.users.toLocaleString('en-US')}; ` : ''}${product ? `${f.vCvss.toFixed(1)} × ${+(f.vEpss * 100).toFixed(2)}% = ${+prod(f).toPrecision(3)}; ` : ''}${why(f)}${usable && !days ? '' : ` → ${f.do}`}`).join('. ')}.${n && n < list.length ? ` If only ${n} can be done now: ${list.slice(0, n).map(call).join(', ')}.` : ''}${/although its CVSS is not the reason/.test(turn) ? '' : turn}${gone}${over ? ` ${over} more were not read: 60 at most per question.` : ''}${hint}${only || usable || days ? '' : ' Rule: known exploitation weighs most, then exposure, asset value, EPSS and CVSS.'}${sources}`;
  const full = scan ? `${answer}${scan}${f0.shut ? ' The low place rests on the statement that no untrusted input reaches the flawed functions: record that, and check it again when the code changes.' : ''}` : answer;
  const pick = found(given).length === 1 ? list.find((f) => f.id === found(given)[0]) || f0 : f0;
  return { cve_id: pick.id || null, cvss_base_score: pick.cvss ?? null, first: call(f0), order: list.map(call), findings: list.map((f, k) => ({ rank: k + 1, finding: call(f), cvss_base_score: f.cvss ?? null, cvss_vector: f.vector ?? null, known_exploited: f.kev ? true : f.used === true ? true : f.kevRead ? false : f.used, epss: f.epss ?? null, action: f.do })), status: one ? 'assessed' : 'ranked', ...base, answer: apart ? `${full} The CVE numbers sent beside the question (${found(sent).join(', ')}) are not named in it, so they were not used.` : full };
}
