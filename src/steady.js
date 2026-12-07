// Steady checks each Solana payment before we hand it over. The payment is signed here but not sent; Steady tries it
// on Solana without sending it, reads what would change for our wallet and screens who receives money. "block" means
// we never send it; "ok" or "caution" means we pay and keep Steady's signed verdict with the purchase.
// If Steady cannot be reached we pay as before and record that it was not checked. A check takes 15-20 s (Steady
// screens each recipient through Telegraph), so we wait up to 40 s: a signed payment stays valid for about a minute.
export const STEADY_API = 'https://steady-api-production-df2c081e.up.railway.app';

export function steadyFromEnv(env = process.env, fetchImpl = fetch) {
  if (!env.STEADY_KEY && env.STEADY_PRESIGN !== 'on') return null;
  return steadyChecker({ url: env.STEADY_URL || STEADY_API, key: env.STEADY_KEY || null, fetchImpl });
}

export function steadyChecker({ url = STEADY_API, key = null, fetchImpl = fetch, timeoutMs = 40000 } = {}) {
  // { wallet, transaction (base64), cluster: mainnet|devnet } -> { verdict, reasons, memo, checked_at } or { verdict: null, error }
  return async function check({ wallet, transaction, cluster }) {
    const checked_at = new Date().toISOString();
    try {
      const r = await fetchImpl(`${url.replace(/\/$/, '')}/presign`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key && { 'x-steady-key': key }) },
        body: JSON.stringify({ wallet, transaction, cluster }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { verdict: null, error: `Steady HTTP ${r.status}${j.error ? `: ${String(j.error).slice(0, 120)}` : ''}`, checked_at };
      const v = j.result?.verdict;
      if (!['ok', 'caution', 'block'].includes(v)) return { verdict: null, error: 'Steady gave no verdict', checked_at };
      return { verdict: v, reasons: (j.result.reasons || []).map(String).slice(0, 8), simulation_ok: j.result.simulation?.ok ?? null, memo: j.memo || null, checked_at };
    } catch (e) {
      return { verdict: null, error: `Steady unreachable: ${String(e.message || e).slice(0, 120)}`, checked_at };
    }
  };
}

// Steady's /presign takes "mainnet" or "devnet"
export const steadyCluster = (solanaCluster) => (solanaCluster === 'mainnet-beta' ? 'mainnet' : 'devnet');

// one line for a page: what Steady said about the payment before it was sent
export function steadyLine(s) {
  if (!s) return null;
  if (!s.verdict) return 'not checked by Steady (Steady could not be reached)';
  return `checked by Steady before sending: ${s.verdict}`;
}

// the same, short enough for the cost column
export const steadyShort = (s) => (!s ? null : s.verdict ? `Steady check: ${s.verdict}` : 'Steady: not reached');
