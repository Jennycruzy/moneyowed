// Argus (an execution layer for AI trading agents on Strike, and a Telegraph miner) prices a coin from Strike's live
// order book. When a vendor bill is paid in crypto, MONEY OWED keeps the bill and the credit in that coin, and buys
// the dollar value at check time from Argus's miner on Telegraph (CRYPTO_PRICE_USD, about $0.01).
export const COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB'];
export const ARGUS_MINER_ID = process.env.ARGUS_MINER_ID || '6262';

export function readCoin(v) {
  if (v == null || String(v).trim() === '' || /^usd$/i.test(String(v).trim())) return null;
  const c = String(v).trim().toUpperCase();
  return COINS.includes(c) ? c : undefined; // undefined = given but not a coin Argus prices
}

// first value of one of `keys`, anywhere in the answer (the node may wrap the miner's response)
function find(obj, keys, depth = 4) {
  if (!obj || typeof obj !== 'object' || depth < 0) return undefined;
  for (const k of keys) if (obj[k] != null && typeof obj[k] !== 'object') return obj[k];
  for (const v of Object.values(obj)) { const hit = find(v, keys, depth - 1); if (hit !== undefined) return hit; }
  return undefined;
}

export function readPrice(answer) {
  const n = Number(find(answer, ['price_usd', 'price', 'mid_usd']));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// One paid ask to Argus's miner. Returns the price with where it came from, or why there is none.
export async function priceFromArgus(tg, symbol, { bucket = 'default', checkId = null, minerId = ARGUS_MINER_ID } = {}) {
  const base = { symbol, source: 'Argus on Telegraph (CRYPTO_PRICE_USD), mid price on Strike\'s live order book', requested_miner: minerId };
  if (!tg) return { ...base, price_usd: null, error: 'Telegraph buying is switched off on this server' };
  let p;
  try { p = await tg.ask({ intent: 'CRYPTO_PRICE_USD', params: { symbol } }, { minerId, bucket, checkId }); }
  catch (e) { return { ...base, price_usd: null, error: String(e.message || e).slice(0, 160) }; }
  const price = p.status === 200 ? readPrice(p.answer) : null;
  return {
    ...base, price_usd: price, as_of: find(p.answer, ['as_of', 'timestamp']) ?? p.at, best_bid: Number(find(p.answer, ['best_bid'])) || null, best_ask: Number(find(p.answer, ['best_ask'])) || null,
    miner_id: p.miner_id, miner_name: p.miner_name, cost_usd: p.cost_usd, answer_sha256: p.answer_sha256, paid: p.paid,
    ...(price == null && { error: p.error || 'the answer had no price' }),
  };
}

const r8 = (x) => Math.round(x * 1e8) / 1e8;
export const fmtCoin = (x, sym) => `${r8(x).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${sym}`;

// The bill was `amount` of `symbol` for the service the check credits (the first owed one on a multi-service plan).
// Adds the coin amounts to the result; dollar figures are there only when Argus gave a price.
export function applyCoin(result, { symbol, amount, quote }) {
  const target = result.services.find((s) => s.credit_pct > 0) || result.services[0];
  for (const s of result.services) {
    if (s !== target) continue;
    s.fee_coin = amount;
    s.credit_coin = r8(amount * s.credit_pct / 100);
  }
  result.paid_in = { symbol, bill: amount, service: target.service, ...quote };
  result.credit_coin_total = target.credit_pct > 0 ? target.credit_coin : 0;
  return result;
}
