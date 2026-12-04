// Selling a credit check to any agent over x402: no account, no key, pay per check in USDC on Base or Solana.
// GET /x402/check?vendor=bitbucket&period=2026-11&spend=2000 answers 402 with the price on each chain; the agent pays
// with any x402 client and gets the full result, the proof file and its Solana stamp. The input is checked first, so
// a request that cannot be answered (unknown vendor, bad period) is refused free, and the payment is settled only
// once the result is ready: an agent never pays for nothing.
import { x402ResourceServer, HTTPFacilitatorClient } from '@x402/core/server';
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from '@x402/core/http';
import { registerExactEvmScheme } from '@x402/evm/exact/server';
import { registerExactSvmScheme } from '@x402/svm/exact/server';
import { networkInfo } from './networks.js';

const CHAINS = {
  testnet: { base: 'eip155:84532', solana: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1' },
  mainnet: { base: 'eip155:8453', solana: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp' },
};

export async function sellSettings(env = process.env) {
  const mode = String(env.MONEYOWED_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';
  let base = env.MONEYOWED_SELL_BASE || null, solana = env.MONEYOWED_SELL_SOLANA || null;
  if (!base && env.TELEGRAPH_PRIVATE_KEY) { const { privateKeyToAccount } = await import('viem/accounts'); base = privateKeyToAccount(env.TELEGRAPH_PRIVATE_KEY.trim()).address; }
  if (!solana && env.SOLANA_PRIVATE_KEY) {
    const { createKeyPairSignerFromBytes } = await import('@solana/kit'); const { base58 } = await import('@scure/base');
    solana = (await createKeyPairSignerFromBytes(base58.decode(env.SOLANA_PRIVATE_KEY.trim()))).address;
  }
  const payTo = Object.fromEntries(Object.entries({ base, solana }).filter(([, v]) => v));
  return { on: env.MONEYOWED_SELL !== 'off' && Object.keys(payTo).length > 0, mode, price: `$${Number(env.MONEYOWED_SELL_PRICE || 0.05).toFixed(2)}`, renewal_price: `$${Number(env.MONEYOWED_SELL_RENEWAL_PRICE || 0.25).toFixed(2)}`, payTo, facilitator: env.X402_FACILITATOR || 'https://x402.org/facilitator' };
}

export async function createSeller(settings, { facilitatorClient = null } = {}) {
  const server = new x402ResourceServer(facilitatorClient || new HTTPFacilitatorClient({ url: settings.facilitator }));
  const nets = CHAINS[settings.mode];
  registerExactEvmScheme(server, { networks: [nets.base] });
  registerExactSvmScheme(server, { networks: [nets.solana] });
  await server.initialize();
  const requirements = [];
  for (const [chain, payTo] of Object.entries(settings.payTo)) requirements.push(...await server.buildPaymentRequirements({ scheme: 'exact', network: nets[chain], payTo, price: settings.price }));

  return {
    requirements,
    // the 402 a buyer sees: headers and body
    async paymentRequired(url, description, error) {
      const pr = await server.createPaymentRequiredResponse(requirements, { url, description, mimeType: 'application/json' }, error);
      return { headers: { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(pr), 'content-type': 'application/json' }, body: pr };
    },
    // header -> { payload, requirement } or { error } (nothing is charged yet)
    async verify(header) {
      let payload;
      try { payload = decodePaymentSignatureHeader(header); } catch { return { error: 'the payment header could not be read' }; }
      const net = payload.accepted?.network || payload.network;
      const requirement = requirements.find((r) => r.network === net && r.scheme === (payload.accepted?.scheme || 'exact'));
      if (!requirement) return { error: `no offer on ${networkInfo(net).name}` };
      const v = await server.verifyPayment(payload, requirement).catch((e) => ({ isValid: false, invalidReason: e.message }));
      if (!v.isValid) return { error: `payment not valid: ${v.invalidReason || 'refused by the facilitator'}` };
      return { payload, requirement, payer: v.payer || null };
    },
    // settle a verified payment; returns { ok, tx, payer, network, header } or { error }
    async settle({ payload, requirement }) {
      const s = await server.settlePayment(payload, requirement).catch((e) => ({ success: false, errorReason: e.message }));
      if (!s.success) return { error: `payment not settled: ${s.errorReason || 'facilitator error'}` };
      return { ok: true, tx: s.transaction, payer: s.payer || null, network: s.network || requirement.network, amount_usd: Number(requirement.amount) / 1e6, header: encodePaymentResponseHeader(s) };
    },
  };
}

export const txUrl = (tx, network) => (String(network).startsWith('solana:')
  ? `https://explorer.solana.com/tx/${tx}${network === CHAINS.mainnet.solana ? '' : '?cluster=devnet'}`
  : `https://${network === CHAINS.mainnet.base ? '' : 'sepolia.'}basescan.org/tx/${tx}`);
