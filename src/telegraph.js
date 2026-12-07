// Buying intelligence on Telegraph (testnet): in USDC through the node's x402 "exact" offers (Solana devnet, Base
// Sepolia) when payers are set, with the escrow payment path as the fallback.
// Every purchase is recorded with miner, route, cost, latency and the answer's hash; spending stops at the limits.
import crypto from 'node:crypto';
import { privateKeyToAccount } from 'viem/accounts';
import { explorerTx, solanaPayer } from './solanapay.js';
import { steadyFromEnv } from './steady.js';
import { basePayer } from './basepay.js';
import { paymentSettings, refuseOffer } from './networks.js';

// TELEGRAPH_PAY lists the chains to pay on, in order: "solana", "base" or "solana,base". Each payer that cannot pay
// (no offer, refused, unfunded) hands the ask to the next one, and escrow comes last.
// Solana pays from SOLANA_PRIVATE_KEY; Base from BASE_PRIVATE_KEY, or TELEGRAPH_PRIVATE_KEY when that is not set.
export function payersFromEnv(env = process.env) {
  const want = String(env.TELEGRAPH_PAY || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const kind of want) {
    let p = null;
    if (kind === 'solana' && env.SOLANA_PRIVATE_KEY) p = solanaPayer(env.SOLANA_PRIVATE_KEY, { steady: steadyFromEnv(env) }).then((x) => ({ kind: 'solana', ...x }));
    if (kind === 'base' && (env.BASE_PRIVATE_KEY || env.TELEGRAPH_PRIVATE_KEY)) p = basePayer(env.BASE_PRIVATE_KEY || env.TELEGRAPH_PRIVATE_KEY);
    if (p) { p.catch(() => {}); out.push({ kind, payer: p }); }
  }
  return out;
}

export const NODE = process.env.TELEGRAPH_NODE || 'https://devnode.telegraphprotocol.com/engine';

export class SpendLimitError extends Error { constructor(m) { super(m); this.code = 'LIMIT_REACHED'; } }

export class Telegraph {
  // ledger: { spentToday(bucket) -> usd, record(purchase) }
  // payers: [{ kind, payer }] tried in order before escrow (payersFromEnv); solana: one Solana payer, kept for callers
  // that pass only that
  constructor({ privateKey, ledger, limits = { perBucketUsd: 0.2, globalUsd: 3 }, fetchImpl = fetch, solana, payers, payment = paymentSettings() } = {}) {
    if (!privateKey) throw new Error('TELEGRAPH_PRIVATE_KEY is not set');
    this.acct = privateKeyToAccount(privateKey);
    this.from = this.acct.address.toLowerCase();
    this.ledger = ledger;
    this.limits = limits;
    this.fetch = fetchImpl;
    this.payers = payers ?? (solana !== undefined ? (solana ? [{ kind: 'solana', payer: solana }] : []) : payersFromEnv());
    this.payment = payment; // { mode: testnet|mainnet, maxAskUsd }: checked before anything is signed
    this.pending = []; // payments under way: { bucket, cost }
  }

  // body: { intent, query, params }. minerId: direct pick, or null for the node's own routing.
  async ask(body, { minerId = null, bucket = 'default', checkId = null } = {}) {
    const url = minerId ? `${NODE}/v1/ask/${minerId}` : `${NODE}/v1/ask`;
    const t0 = Date.now();
    let r = await this.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status !== 402) {
      const text = await r.text();
      return this.#done({ body, minerId, bucket, checkId, status: r.status, text, cost: 0, ms: Date.now() - t0, paid: false });
    }
    const challenge = await r.json();
    const exactErrors = {};
    for (const { kind, payer } of this.payers) {
      const paid = await this.#payExact(kind, payer, url, body, r, challenge, { minerId, bucket, checkId, t0 }).catch((err) => ({ error: err.message }));
      if (paid?.purchase) return paid.purchase;
      exactErrors[`${kind}_error`] = String(paid?.error || `no ${kind} payment option offered`).slice(0, 200);
    }
    const e = (challenge.accepts || []).find((a) => a.scheme === 'escrow');
    if (!e) return this.#done({ body, minerId, bucket, checkId, status: 402, text: JSON.stringify(challenge), cost: 0, ms: Date.now() - t0, paid: false, error: 'no escrow payment option offered' });
    const amount = (e.extra.message.match(/Amount: (\d+) uUSDC/) || [])[1];
    const cost = Number(amount) / 1e6;
    const refused = refuseOffer({ network: e.network, costUsd: cost }, this.payment);
    if (refused) return this.#done({ body, minerId, bucket, checkId, status: 402, text: JSON.stringify(challenge), cost: 0, ms: Date.now() - t0, paid: false, error: refused, payment: { network: e.network, scheme: 'escrow', ...exactErrors } });
    const release = this.#hold(bucket, cost);
    try {
      const now = Math.floor(Date.now() / 1000);
      const va = String(now - 30), vb = String(now + 80), nonce = crypto.randomBytes(16).toString('hex'); // node accepts windows up to 2 minutes
      const msg = e.extra.message.replace('{from}', this.from).replace('{nonce}', nonce).replace('{validAfter}', va).replace('{validBefore}', vb);
      const signature = await this.acct.signMessage({ message: msg });
      const pay = { x402Version: 2, scheme: 'escrow', network: e.network, payload: { signature, authorization: { from: this.from, to: e.payTo.toLowerCase(), value: amount, validAfter: va, validBefore: vb, nonce } } };
      r = await this.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'X-PAYMENT': Buffer.from(JSON.stringify(pay)).toString('base64') }, body: JSON.stringify(body) });
      const text = await r.text();
      const rh = r.headers.get('x-telegraph-receipt');
      let receipt = null;
      if (rh) { try { receipt = JSON.parse(Buffer.from(rh, 'base64').toString('utf8')); } catch { receipt = rh; } }
      return this.#done({ body, minerId, bucket, checkId, status: r.status, text, cost: r.ok ? cost : 0, ms: Date.now() - t0, paid: r.ok, receipt, nonce, payment: { network: e.network, scheme: 'escrow', ...exactErrors } });
    } finally { release(); }
  }

  // Pay this ask in USDC through the node's x402 "exact" offer on the payer's chain. Returns { purchase } when the node
  // answered, or { error } to hand the ask to the next payer (and finally escrow).
  async #payExact(kind, payerP, url, body, res402, challenge, { minerId, bucket, checkId, t0 }) {
    const payer = await payerP;
    const offer = await payer.pay(res402, challenge, (o) => refuseOffer(o, this.payment));
    if (!offer) return { error: `no ${kind} payment option offered` };
    // Steady blocked it: nothing was sent, and the ask is not paid another way either
    if (offer.steady?.verdict === 'block') return { purchase: this.#done({ body, minerId, bucket, checkId, status: 402, text: JSON.stringify(challenge), cost: 0, ms: Date.now() - t0, paid: false, error: offer.refused, payment: { network: offer.network || null, scheme: 'exact', payer: payer.address, steady: offer.steady }, from: payer.address }) };
    if (offer.refused) return { error: offer.refused };
    const refused = refuseOffer({ network: offer.network, costUsd: offer.cost_usd }, this.payment); // a payer that ignores refuse()
    if (refused) return { error: refused };
    const release = this.#hold(bucket, offer.cost_usd);
    try {
      const r = await this.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...offer.headers }, body: JSON.stringify(body) });
      const text = await r.text();
      // refused payment: hand on. Any other failure is the miner's or the node's: record it, do not ask again.
      if (r.status === 402) return { error: `${kind} payment not accepted (HTTP 402: the node did not take it; is the wallet funded with ${kind === 'solana' ? 'devnet' : 'Base Sepolia'} USDC?)` };
      const steady = offer.steady ? { steady: offer.steady } : {};
      if (!r.ok) return { purchase: this.#done({ body, minerId, bucket, checkId, status: r.status, text, cost: 0, ms: Date.now() - t0, paid: false, payment: { network: offer.network, scheme: 'exact', payer: payer.address, ...steady }, from: payer.address }) };
      const settle = payer.settled(r);
      const tx = settle?.transaction || null;
      const link = payer.explorerTx || explorerTx;
      const payment = { network: offer.network, scheme: 'exact', asset: offer.asset, pay_to: offer.pay_to, payer: payer.address, tx, tx_url: tx ? link(tx, offer.network) : null, ...steady };
      return { purchase: this.#done({ body, minerId, bucket, checkId, status: r.status, text, cost: offer.cost_usd, ms: Date.now() - t0, paid: true, payment, from: payer.address }) };
    } finally { release(); }
  }

  // check the limits and count this payment as under way until it is recorded; returns the release
  #hold(bucket, cost) {
    this.#checkLimits(bucket, cost);
    const entry = { bucket, cost };
    this.pending.push(entry);
    return () => { this.pending = this.pending.filter((x) => x !== entry); };
  }

  #checkLimits(bucket, cost) {
    // payments still in flight count too, so asks bought at the same time cannot pass the limit together
    const inFlight = (b) => this.pending.filter((x) => b === null || x.bucket === b).reduce((t, x) => t + x.cost, 0);
    const spentBucket = this.ledger.spentToday(bucket) + inFlight(bucket), spentAll = this.ledger.spentToday(null) + inFlight(null);
    if (spentBucket + cost > this.limits.perBucketUsd) throw new SpendLimitError(`daily limit for this user reached ($${spentBucket.toFixed(2)} of $${this.limits.perBucketUsd.toFixed(2)})`);
    if (spentAll + cost > this.limits.globalUsd) throw new SpendLimitError(`daily service limit reached ($${spentAll.toFixed(2)} of $${this.limits.globalUsd.toFixed(2)})`);
  }

  #done(p) {
    let parsed = null;
    try { parsed = JSON.parse(p.text); } catch { /* not JSON */ }
    const purchase = {
      at: new Date().toISOString(), check_id: p.checkId, bucket: p.bucket, intent: p.body.intent, route: p.minerId ? 'direct' : 'auto',
      requested_miner: p.minerId, miner_id: parsed?.miner_id ?? p.minerId, miner_name: parsed?.miner_name ?? null,
      status: p.status, paid: p.paid, cost_usd: p.cost, latency_ms: p.ms, error: p.error || (p.status >= 400 ? (parsed?.error || p.text.slice(0, 300)) : null),
      question_sha256: crypto.createHash('sha256').update(JSON.stringify(p.body)).digest('hex'), answer: parsed?.result ?? null, answer_sha256: crypto.createHash('sha256').update(p.text).digest('hex'),
      node_cost_usd: parsed?.cost_usd ?? null, node_timestamp: parsed?.timestamp ?? null, receipt: p.receipt || null, payment_nonce: p.nonce || null, from: p.from || this.from,
      ...(p.payment && { payment: p.payment }),
    };
    this.ledger?.record(purchase);
    return purchase;
  }
}

// What we ask SLA miners, in the form today's SLA miners accept (params: service, period; target in the text).
export function slaQuestion({ vendorName, serviceName, threshold, periodStart, periodEnd, periodKey, regions = [] }) {
  // Name the covered service when it is a named part of the vendor (e.g. "GitHub Actions"), and the region for clouds.
  const vendorWord = vendorName.toLowerCase().split(' ').pop();
  const svc = regions.length ? `${serviceName} ${regions[0]}` : (serviceName.toLowerCase().startsWith(vendorWord) && serviceName.toLowerCase() !== vendorName.toLowerCase() && !/\(/.test(serviceName) ? serviceName : vendorName);
  const a = periodStart.toISOString().slice(0, 10), b = new Date(+periodEnd - 1).toISOString().slice(0, 10);
  return {
    intent: 'SLA_COMPLIANCE_GENERAL',
    params: { service: svc.toLowerCase().replace(/\s*\(.*\)$/, '').replace(/\s+/g, ' '), period: `${a} to ${b}` },
    query: `Did ${serviceName.toLowerCase().includes(vendorName.toLowerCase().split(' ').pop()) ? serviceName : `${vendorName} ${serviceName}`} meet a ${threshold}% uptime SLA for ${periodKey} (${a} to ${b} UTC)? Give the uptime percentage, outage minutes and the incidents counted.`,
  };
}

// Read the common answer shapes into {uptime_pct, compliant, period_label} without trusting them.
// Reads the uptime and verdict from fields when a miner gives them, otherwise from its plain-language answer
// ("99.5% uptime ... so the SLA was missed"). Only an explicit figure or verdict counts; nothing is inferred.
export function readSlaAnswer(answer) {
  if (typeof answer === 'string') answer = { answer };
  if (!answer || typeof answer !== 'object') return { usable: false, why: 'no answer' };
  const text = typeof answer.answer === 'string' ? answer.answer : '';
  const textUp = (text.match(/(\d{1,3}(?:\.\d+)?)% uptime/) || [])[1];
  const textVerdict = /\bSLA was (met|kept)\b/i.test(text) ? true : /\bSLA was (missed|breached)\b/i.test(text) ? false : null;
  const up = Number(answer.uptime_pct ?? answer.uptime ?? answer.availability_pct ?? textUp ?? NaN);
  const compliant = typeof answer.compliant === 'boolean' ? answer.compliant : (typeof answer.met === 'boolean' ? answer.met : textVerdict);
  const period = answer.period ?? answer.window ?? null;
  return { usable: Number.isFinite(up) || compliant !== null, uptime_pct: Number.isFinite(up) ? up : null, compliant, period_label: period, incidents_listed: Array.isArray(answer.incidents) ? answer.incidents.length : 0 };
}
