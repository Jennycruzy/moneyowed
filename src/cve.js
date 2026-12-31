// How severe one CVE is and what it affects: the CVSS score from NVD, affected and fixed versions from the CVE record, known
// exploitation from CISA KEV and the chance of it from EPSS. Each figure carries its source; nothing missing is guessed.
import { nvdOne, scorer, records, loadKev, getJson, band, pct, NICK } from './triage.js';

const ORG = 'https://cveawg.mitre.org/api/cve/', kept = new Map();
async function recordOf(id) {
  const k = kept.get(id); if (k && Date.now() - k.at < 6 * 36e5) return k.v;
  const d = await getJson(ORG + id), v = readAffected(d); if (kept.size > 1500) kept.delete(kept.keys().next().value); kept.set(id, { v, at: Date.now() }); return v;
}
const plain = (v) => /^v?\d+(?:\.\d+)*(?:[-_.]?[a-z]+\d*)?$/i.test(v || '');
// one product's versions in words, and as ranges that a stated version can be held against
export function readAffected(d) {
  const c = d.containers?.cna || {}, out = [], seen = new Set();
  for (const a of c.affected || []) {
    const name = [a.vendor && !/^n\/a$/i.test(a.vendor) && !String(a.product || '').toLowerCase().startsWith(a.vendor.toLowerCase()) ? a.vendor : '', a.product && !/^n\/a$/i.test(a.product) ? a.product : a.packageName || ''].filter(Boolean).join(' ').trim(), says = [], ranges = [];
    // some records give "affected before 8.4.0" with 8.4.0 in both fields, and the first affected release as "unaffected before 7.69.0"
    const un = (a.versions || []).filter((v) => v.status === 'unaffected' && plain(v.lessThan) && (String(v.version || '').trim() === String(v.lessThan).trim() || /^0(?:\.0)*$/.test(String(v.version || '').trim()))).map((v) => String(v.lessThan).trim()), floor = un.length === 1 ? un[0] : null;
    for (const v of a.versions || []) {
      if (v.status !== 'affected') continue; const from = String(v.version || '').trim(), lt = v.lessThan, le = v.lessThanOrEqual, ch = (v.changes || []).filter((x) => x.status === 'unaffected').map((x) => x.at), turns = (v.changes || []).filter((x) => plain(x.at)).map((x) => [x.at, x.status === 'affected']), same = !!v.lessThan && from === String(v.lessThan).trim(), start = same ? floor : plain(from) && !/^0(?:\.0)*$/.test(from) ? from : null;
      if (lt && plain(lt)) { says.push(start ? `${start} to before ${lt}` : `before ${lt}`); ranges.push({ from: start, lt, turns }); }
      else if (le && plain(le)) { says.push(start ? `${start} to ${le}` : `up to ${le}`); ranges.push({ from: start, le, turns }); }
      else if (ch.length) { says.push(`from ${from}, fixed in ${ch.join(', ')}`); ranges.push({ from: plain(from) ? from : null, turns }); }
      else if (from && !/^(?:n\/a|unspecified|unknown|0|\*|all)$/i.test(from)) { says.push(from); if (plain(from)) ranges.push({ is: from }); else { const m = /^(?:<|<=|before|prior to)\s*v?(\d[\w.-]*)$/i.exec(from); if (m) ranges.push(/=/.test(from) ? { le: m[1] } : { lt: m[1] }); } }
    }
    if (!says.length && a.defaultStatus !== 'affected') continue; const key = `${name}|${says}`; if (seen.has(key)) continue; seen.add(key); out.push({ name: name || 'the product', says, ranges });
  }
  return { affected: out, title: c.title || null, cwe: [...new Set([c, ...(d.containers?.adp || [])].flatMap((x) => x.problemTypes || []).flatMap((p) => p.descriptions || []).map((x) => x.description).filter((x) => /^CWE-\d+/.test(x || '')))].slice(0, 2) };
}
const parts = (v) => (String(v).replace(/^v/i, '').toLowerCase().match(/\d+|[a-z]+/g) || []).map((x) => (/^\d/.test(x) ? +x : x));
export function cmp(a, b) { const x = parts(a), y = parts(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const p = x[i] ?? 0, q = y[i] ?? 0; if (p === q) continue; if (typeof p === 'number' && typeof q === 'number') return p - q; return null; } return 0; }
// true or false only when every range could be compared, with fixes inside a range followed; a range whose end lies before
// its start (a build number, as Citrix writes them) settles nothing
export function hit(v, ranges) { let open = false; for (const r of ranges) { if (r.is) { const c = cmp(v, r.is); if (c === 0) return true; continue; } const end = r.lt || r.le, lo = r.from ? cmp(v, r.from) : 0, hi = end ? cmp(v, end) : -1; if (lo == null || hi == null || r.from && end && !(cmp(end, r.from) >= 0)) { open = true; continue; } if (lo >= 0 && (r.lt || !end ? hi < 0 : hi <= 0)) { const past = (r.turns || []).map(([at, bad]) => [cmp(v, at), bad]); if (past.some(([c]) => c == null)) { open = true; continue; } const now = past.filter(([c]) => c >= 0).at(-1); if (!now || now[1]) return true; } } return open || !ranges.length ? null : false; }
const V = { AV: { N: 'over the network', A: 'from the same network', L: 'with local access', P: 'with physical access' }, PR: { N: 'without a login', L: 'with a normal login', H: 'with an administrator login' }, UI: { N: 'with no action by a user', R: 'if a user acts', P: 'if a user acts', A: 'if a user acts' } };
const how = (vec) => { const g = Object.fromEntries(String(vec || '').split('/').map((x) => x.split(':'))), w = [V.AV[g.AV], V.PR[g.PR], V.UI[g.UI]].filter(Boolean); return w.length === 3 ? ` It can be used ${w.join(', ')}.` : ''; };

export async function answerCve(q = {}, { fetchRecords = records, fetchKev = loadKev, fetchRecord = recordOf, fetchOne = nvdOne, now = new Date() } = {}) {
  const t = `${q.question || q.query || q.prompt || ''}`.slice(0, 6000), all = `${t} ${Array.isArray(q.cve_id) ? q.cve_id.join(' ') : q.cve_id || q.cve || ''}`.replace(/[\u2010-\u2015]/g, '-'), nick = Object.entries(NICK).filter(([n]) => new RegExp(`\\b${n}\\b`, 'i').test(t));
  const typed = [...all.matchAll(/\bCVE[-\s_]?(\d{4})[-\s_](\d{4,7})\b/gi)].map((m) => `CVE-${m[1]}-${m[2]}`), ids = [...new Set([...typed, ...nick.map(([, i]) => i)])].slice(0, 12), base = { checked_at: `${now.toISOString().slice(0, 19)}Z` }, none = { cve_id: ids[0] || null, cvss_score: null, severity: null, cvss_vector: null, known_exploited: null, epss: null, ...base };
  if (!ids.length) return { ...none, status: 'cve_missing', answer: 'NOT LOOKED UP: the question gives no CVE number (for example CVE-2021-44228), so no score is stated.' };
  const [{ out, miss }, k, recs] = await Promise.all([fetchRecords(ids), fetchKev().catch(() => null), Promise.all(ids.slice(0, 6).map((i) => fetchRecord(i).catch(() => null)))]);
  if (!out.size) { if (miss.some((x) => x.why !== 'no such record')) throw new Error('no vulnerability source answered'); return { ...none, status: 'not_found', answer: `NOT FOUND: ${ids.join(', ')} has no record in NVD or the CVE programme. Check the number; no score is guessed.` }; }
  const ver = ids.length === 1 ? (/\b(?:version|release|v|[a-z][\w-]*)\s*v?(\d+\.\d+(?:\.\d+)*(?:[-_.]?[a-z]+\d*)?)\b(?!\s*(?:\/|out of|%))/i.exec(t.replace(/\bCVSS\s*v?\d(?:\.\d)?|\bCVE-\S+/gi, ' ')) || [])[1] : null;
  const scoreTalk = /\b(?:is|at|as|was|says|rated|scored?)\s+(?:a\s+)?\d{1,2}\.\d\b/i.test(t.replace(/\bCVE-\S+/gi, 'it')) && /\b(?:scor\w+|CVSS|NVD|rated|rating|severity)\b/i.test(t) && /^\d{1,2}\.\d$/.test(ver || ''), run = scoreTalk ? null : ver;
  const wantOld = /\bCVSS\s*(?:v|version\s*)?2(?:\.0)?\b|\bv2(?:\.0)?\s+(?:base\s+)?score\b/i.test(t) ? 'v2' : /\bCVSS\s*(?:v|version\s*)?4(?:\.0)?\b|\bv4(?:\.0)?\s+(?:base\s+)?score\b/i.test(t) ? 'v4' : null, old = new Map();
  if (wantOld) await Promise.all(ids.slice(0, 2).map(async (i) => { try { const x = out.get(i)?.[wantOld] !== undefined ? out.get(i) : await fetchOne(i); if (x) old.set(i, { was: x[wantOld] }); } catch { /* the v3 score still stands */ } }));
  const lines = ids.map((i, n) => {
    const r = out.get(i); if (!r) return `${i}: no record was found; no score is guessed.`; if (r.state === 'rejected') return `${i}: REJECTED, the record was withdrawn, so it has no score to use.`;
    const e = k?.of[i], a = recs[n], call = `${i}${nick.find(([, x]) => x === i) ? ` (${new RegExp(nick.find(([, x]) => x === i)[0], 'i').exec(t)[0]})` : ''}`, by = r.by === 'NVD' ? 'NVD' : r.by && !/@|^[0-9a-f-]{30,}$/.test(r.by) ? r.by : `${scorer(r.by)}; NVD has given no v3 score of its own`;
    const score = r.cvss != null ? `CVSS v${r.version} base score ${r.cvss.toFixed(1)}, ${band(r.cvss)} (scored by ${by}; ${r.vector})` : 'no CVSS score has been published yet';
    const names = (a?.affected || []).slice(0, ids.length > 1 ? 1 : 4).map((x) => `${x.name}${x.says.length ? ` ${x.says.slice(0, 8).join(', ')}${x.says.length > 8 ? ` and ${x.says.length - 8} more ranges` : ''}` : ''}`).join('; '), more = (a?.affected.length || 0) - 4;
    let own = ''; if (run && a) { const held = a.affected.filter((x) => x.ranges.length), h = held.map((x) => hit(ver, x.ranges)), many = held.length > 1; own = h.includes(true) ? ` Version ${ver} is in an affected range${many ? ` (${held[h.indexOf(true)].name})` : ''}: update it.` : h.length && h.every((x) => x === false) ? ` Version ${ver} is outside the affected ranges in the CVE record; check the vendor's own notice before relying on it.` : new RegExp(`(?<!(?:before|prior to|fixed in|until|to|than|patched in|upgrade to|release|releases) (?:version )?)(?<![\\d.])${ver.replace(/\./g, '\\.')}(?![\\w]|\\.\\d)`, 'i').test(r.text) ? ` The record names version ${ver} itself: treat it as affected.` : ` Whether version ${ver} is affected cannot be settled from the ranges in the record; check the vendor's notice.`; }
    const text = r.text.length > 330 ? `${r.text.slice(0, 330).replace(/\s\S*$/, '')}…` : r.text;
    const o = old.get(i), said = o?.was ? wantOld === 'v2' ? `CVSS v2 base score ${o.was.cvss.toFixed(1)}, ${o.was.cvss >= 7 ? 'high' : o.was.cvss >= 4 ? 'medium' : 'low'} (scored by NVD; ${o.was.vector}). By the newer scale: ` : `CVSS v4.0 base score ${o.was.cvss.toFixed(1)}, ${band(o.was.cvss)} (scored by ${scorer(o.was.by)}; ${o.was.vector}). By v3: ` : o ? `NVD's record holds no CVSS ${wantOld} score for it. ` : '';
    return `${call}: ${said}${score}.${r.other && ids.length === 1 ? ` Another score exists: ${r.other.cvss.toFixed(1)}, from ${scorer(r.other.by)}.` : ''}${own}${ids.length === 1 && text ? ` ${text}${/[.…]$/.test(text) ? '' : '.'}` : ''}${ids.length === 1 ? how(r.vector) : ''}${names ? ` Affected: ${names}${ids.length === 1 && more > 0 ? `; and ${more} more products` : ''}.` : ''}${e ? ` Known to be exploited: in CISA KEV since ${e.added}${e.ransom ? ', used by ransomware' : ''}.` : k ? ' Not in CISA KEV.' : ''}${r.epss != null ? ` EPSS ${pct(r.epss)} chance of exploitation in 30 days.` : ''}`;
  });
  const got = ids.filter((i) => out.get(i) && out.get(i).state !== 'rejected'), f = out.get(ids[0]), top = [...got].sort((a, b) => (out.get(b).cvss ?? -1) - (out.get(a).cvss ?? -1)), cmpr = got.length > 1 && out.get(top[0]).cvss != null ? (out.get(top[0]).cvss === out.get(top[1]).cvss ? ` ${top.filter((i) => out.get(i).cvss === out.get(top[0]).cvss).join(' and ')} share the highest score.` : ` The highest is ${top[0]}.`) : '';
  return { ...none, cvss_score: f?.state === 'rejected' ? null : f?.cvss ?? null, severity: f?.cvss != null && f.state !== 'rejected' ? band(f.cvss) : null, cvss_vector: f?.vector ?? null, known_exploited: k ? !!k.of[ids[0]] : null, epss: f?.epss ?? null, published: f?.published || null, status: !f ? 'partly_found' : f.state === 'rejected' ? 'rejected' : f.cvss == null ? 'no_score' : 'found', answer: `${lines.join(' ')}${cmpr} Read ${new Date(Math.min(+now, ...got.map((i) => out.get(i).at || +now))).toISOString().slice(0, 10)} from NVD, the CVE record${k ? ', CISA KEV' : ''} and FIRST EPSS.` };
}
