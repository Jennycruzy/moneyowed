// Second opinions from Telegraph SLA miners, compared with our own scoped computation.
// Our verdict never silently follows a bought answer; every disagreement is shown with its reason.
import { slaQuestion, readSlaAnswer, SpendLimitError, NODE } from './telegraph.js';
import { networkInfo } from './networks.js';
import { vendorInfo } from './vendors.js';

// Which other SLA miners are asked by name. A list in SLA_SECOND_OPINION_MINERS is used as given. Without one, the best-ranked
// SLA miners on Telegraph that are not ours are asked, read from the node's public ranking and kept for an hour: a fixed list
// goes stale the day one of its miners leaves the network.
export const SECOND_OPINION_MINERS = (process.env.SLA_SECOND_OPINION_MINERS || '').split(',').map((x) => x.trim()).filter(Boolean);
const RANKING = (() => { try { return `${new URL(NODE).origin}/leaderboard/miners?intent=SLA_COMPLIANCE_GENERAL`; } catch { return null; } })();
let ranked = { at: 0, list: [] };
export async function rankedPicks({ fetchImpl = fetch, now = Date.now(), url = RANKING } = {}) {
  if (ranked.list.length && now - ranked.at < 3600e3) return ranked.list;
  try {
    const r = await fetchImpl(url, { signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'moneyowed/1.0' } });
    const rows = (await r.json())?.intents?.SLA_COMPLIANCE_GENERAL || [];
    const list = rows.filter((x) => x.activation_status === 'active' && x.score > 0 && !/^moneyowed-/.test(x.miner_slug))
      .sort((x, y) => x.rank - y.rank).slice(0, 5).map((x) => ({ id: x.miner_slug, rank: x.rank }));
    if (list.length) ranked = { at: now, list };
  } catch { /* the ranking could not be read: the last list read is used */ }
  return ranked.list;
}
// the registration id each named miner answered under, learned from its answers, so a miner Telegraph's own routing
// has just paid is not paid again under its name
const answersAs = new Map();
// after a restart the same is read back from the purchases already made
export const learnAnswersAs = (purchases) => { for (const p of purchases || []) if (p.route === 'direct' && p.status === 200 && p.requested_miner && p.miner_id != null && String(p.requested_miner) !== String(p.miner_id)) answersAs.set(String(p.requested_miner), String(p.miner_id)); };
const unrouted = (purchase) => Boolean(purchase) && !purchase.paid && purchase.status >= 500;

// Our own miner's ids: the first is the one to pin. Telegraph now names our miner by its registration id (6198);
// before 3 Dec 2026 it used the YAML id (2611217). Answers under either id are ours and are labelled so.
const SAME_MINER = ['6198', '2611217'];
export const ownIds = (v) => {
  const ids = String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  // settings saved before 3 Dec name only 2611217: either id brings the other, and 6198 is pinned first
  return ids.some((x) => SAME_MINER.includes(x)) ? [...SAME_MINER, ...ids.filter((x) => !SAME_MINER.includes(x))] : ids;
};
export const isOwn = (ids, minerId) => ids.length > 0 && ids.includes(String(minerId));

export async function buySecondOpinions(tg, result, { bucket, checkId, ownMinerId = process.env.OWN_SLA_MINER_ID || null, reuse = null, picks = null, others = 2, rank = rankedPicks } = {}) {
  const s = result.services.find((x) => x.credit_pct > 0) || result.services[0];
  const v = vendorInfo(result.vendor);
  const q = slaQuestion({ vendorName: v?.telegraph_service || result.vendor_name, serviceName: s.service, threshold: s.threshold_pct, periodStart: new Date(result.period_start), periodEnd: new Date(result.period_end), periodKey: result.period, regions: result.regions || [] });
  const own = ownIds(ownMinerId);
  const one = async (p) => {
    try {
      const cached = reuse?.(q, p.minerId);
      const purchase = cached || await tg.ask(q, { minerId: p.minerId, bucket, checkId });
      if (p.minerId && purchase.status === 200 && purchase.miner_id != null) answersAs.set(String(p.minerId), String(purchase.miner_id));
      return { purchase, row: { ...compare(purchase, result, s, q, { own: isOwn(own, purchase.miner_id) }), label: p.label, reused: Boolean(cached) } };
    } catch (e) {
      return { row: e instanceof SpendLimitError ? { label: p.label, error: e.message, code: 'LIMIT_REACHED' } : { label: p.label, error: e.message } };
    }
  };
  // Telegraph routing goes first, so the named picks know which miner it already paid; the named picks are then bought
  // at the same time (each Solana payment waits for Steady's check, so one after another would take minutes)
  const first = await one({ minerId: null, label: 'Telegraph routing (auto)' });
  const out = [first.row];
  if (first.row.code === 'LIMIT_REACHED') return { question: q, opinions: out };
  const asked = new Set(first.purchase?.miner_id ? [String(first.purchase.miner_id)] : []);
  const taken = (id) => asked.has(String(id)) || asked.has(answersAs.get(String(id)));
  const skippedRow = (label) => ({ row: { label, skipped: 'Telegraph routing already bought this miner\'s answer; not paying twice for the same fact' } });
  const given = picks || (SECOND_OPINION_MINERS.length ? SECOND_OPINION_MINERS.map((id) => ({ id })) : null);
  let rest;
  if (given) {
    // a given list: every miner on it gets its row, answered or not
    rest = given.map(({ id }) => { const label = `direct pick ${id}`; if (taken(id)) return skippedRow(label); asked.add(String(id)); return one({ minerId: id, label }); });
  } else {
    // from the ranking: the next miner down is asked when one cannot be reached or was already paid, so the rows are miners that answered
    const queue = [...await rank()];
    const slot = async () => {
      let last = null;
      for (let p = queue.shift(); p; p = queue.shift()) {
        if (taken(p.id)) continue;
        asked.add(String(p.id));
        last = { ...await one({ minerId: p.id, label: `ranked ${p.rank} on Telegraph for SLA answers` }), rank: p.rank };
        if (!unrouted(last.purchase) || last.row.code === 'LIMIT_REACHED') return last;
      }
      return last;
    };
    rest = (await Promise.all(Array.from({ length: others }, slot))).filter(Boolean).sort((x, y) => x.rank - y.rank);
  }
  if (own.length) rest.push(taken(own[0]) ? skippedRow('our scoped SLA miner (disclosed: run by the same team)') : one({ minerId: own[0], label: 'our scoped SLA miner (disclosed: run by the same team)' }));
  for (const r of await Promise.all(rest)) if (r) out.push(r.row);
  return { question: q, opinions: out };
}

// where a paid answer was settled: USDC on Solana or Base (with its transaction), or Telegraph escrow
function paidOn(purchase) {
  const p = purchase.payment;
  if (!p || p.scheme !== 'exact' || !purchase.paid) return {};
  const steady = p.steady ? { steady: { verdict: p.steady.verdict, reasons: p.steady.reasons || [], error: p.steady.error || null, digest: p.steady.memo?.digest || null } } : {};
  return { paid_on: { network: p.network, chain: networkInfo(p.network).name, tx: p.tx || null, tx_url: p.tx_url || null, ...steady } };
}

export function compare(purchase, result, service, question, { own = false } = {}) {
  const base = { miner_id: purchase.miner_id, miner_name: purchase.miner_name, route: purchase.route, cost_usd: purchase.cost_usd, latency_ms: purchase.latency_ms, answer_sha256: purchase.answer_sha256, ...paidOn(purchase) };
  if (purchase.status !== 200) return { ...base, agrees: null, notes: [`not answered: ${String(purchase.error || `HTTP ${purchase.status}`).slice(0, 160)} (not charged)`], raw: null };
  const a = readSlaAnswer(purchase.answer);
  if (a.uptime_pct === null && a.compliant === null) return { ...base, agrees: null, period_label: a.period_label, notes: ['paid, but the answer carried no uptime figure and no verdict'], raw: purchase.answer };
  const notes = [];
  if (a.period_label && !String(a.period_label).includes(question.params.period.slice(0, 7)) && /last|rolling|90|30 days/i.test(String(a.period_label))) notes.push(`answered for "${a.period_label}", not the period asked`);
  if (own) notes.push('ours, same counting rules as this page; Telegraph passes on the five standard fields, the full incident list is at /miner/sla?detail=full');
  else if (!a.incidents_listed) notes.push('no incident list, so the SLA scope cannot be applied to it');
  const ourCompliant = service.uptime_pct >= service.threshold_pct;
  let agrees = null;
  if (a.compliant !== null) agrees = a.compliant === ourCompliant;
  else if (a.uptime_pct !== null) agrees = (a.uptime_pct >= service.threshold_pct) === ourCompliant;
  if (agrees === false) notes.push(`says ${a.compliant ?? (a.uptime_pct >= service.threshold_pct) ? 'met' : 'missed'}; our scoped count says ${ourCompliant ? 'met' : 'missed'}`);
  return {
    ...base, uptime_pct: a.uptime_pct, compliant: a.compliant, period_label: a.period_label, agrees, notes, raw: purchase.answer,
  };
}

// ---------- contract terms bought on Telegraph (CONTRACT_OBLIGATION_AUDIT), checked against the clause the claim rests on
// The vendor's own words go in; an answer agrees only if it names the same notice window and the same place to send the claim.
export function contractQuestion(result) {
  const s = result.services.find((x) => x.credit_pct > 0) || result.services[0];
  const parts = [result.claim.quote, s?.quotes?.threshold, s?.quotes?.tiers].filter(Boolean).map((x) => x.replace(/\s+/g, ' ').trim());
  const contract = `${result.vendor_name} SLA (${result.card.sla_url}). ${parts.join(' ')}`.slice(0, 3000);
  return { intent: 'CONTRACT_OBLIGATION_AUDIT_GENERAL', params: { contract }, query: `What must the customer do to receive a service credit under this SLA, by when, and where must the request go? ${contract}` };
}

export function claimTerms(result) {
  // only what the text we send actually says, so a seller is never marked down for leaving out something it was not shown
  const text = contractQuestion(result).params.contract.replace(/\b(fifteen|thirty|sixty|ten|two|five|seven)\s*\((\d+)\)/gi, '$2');
  const days = (/\bwithin\s+(\d+)\s+(?:business |calendar )?days\b/i.exec(text) || [])[1] || null;
  const where = (/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text) || /\b(GitHub Support|support ticket|Prisma Platform Console|support portal|billing portal)\b/i.exec(text) || [])[0] || null;
  return { days: days ? Number(days) : null, where: where ? where.replace(/[.,;]+$/, '') : null };
}

export function compareTerms(purchase, terms, { own = false } = {}) {
  const base = { miner_id: purchase.miner_id, miner_name: purchase.miner_name, route: purchase.route, cost_usd: purchase.cost_usd, latency_ms: purchase.latency_ms, answer_sha256: purchase.answer_sha256, ...paidOn(purchase) };
  if (purchase.status !== 200) return { ...base, agrees: null, notes: [`not answered: ${String(purchase.error || `HTTP ${purchase.status}`).slice(0, 160)} (not charged)`] };
  const a = purchase.answer || {};
  const said = JSON.stringify([a.obligations, a.clauses, a.summary]).toLowerCase();
  const notes = [];
  const gotDays = terms.days == null ? null : new RegExp(`\\b${terms.days}\\b`).test(said) || (terms.days === 30 && /thirty/.test(said));
  const gotWhere = terms.where == null ? null : said.includes(terms.where.toLowerCase());
  if (gotDays === false) notes.push(`does not give the ${terms.days}-day claim window`);
  if (gotWhere === false) notes.push(`does not say where the claim goes (${terms.where})`);
  if (own) notes.push('ours (disclosed: run by the same team); rule-based, every line quotes the contract');
  const checks = [gotDays, gotWhere].filter((x) => x !== null);
  return { ...base, verdict: a.verdict || null, first_obligation: Array.isArray(a.obligations) ? String(a.obligations[0] || '').slice(0, 200) : null, agrees: checks.length ? checks.every(Boolean) : null, notes };
}

export async function buyContractTerms(tg, result, { bucket, checkId, ownMinerId = process.env.OWN_SLA_MINER_ID || null, reuse = null } = {}) {
  const q = contractQuestion(result);
  const terms = claimTerms(result);
  const plan = [{ minerId: null, label: 'Telegraph routing (auto)' }];
  const own = ownIds(ownMinerId);
  if (own.length) plan.push({ minerId: own[0], label: 'our contract reader (disclosed: same team)' });
  const out = []; const asked = new Set();
  for (const p of plan) {
    if (p.minerId && asked.has(String(p.minerId))) { out.push({ label: p.label, skipped: 'Telegraph routing already bought this answer; not paying twice' }); continue; }
    try {
      const cached = reuse?.(q, p.minerId);
      const purchase = cached || await tg.ask(q, { minerId: p.minerId, bucket, checkId });
      if (purchase.miner_id) asked.add(String(purchase.miner_id));
      out.push({ ...compareTerms(purchase, terms, { own: isOwn(own, purchase.miner_id) }), label: p.label, reused: Boolean(cached) });
    } catch (e) {
      if (e instanceof SpendLimitError) { out.push({ label: p.label, error: e.message, code: 'LIMIT_REACHED' }); break; }
      out.push({ label: p.label, error: e.message });
    }
  }
  return { question: { intent: q.intent, contract_chars: q.params.contract.length }, terms, opinions: out };
}
