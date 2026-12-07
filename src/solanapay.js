// Paying Telegraph in USDC on Solana (devnet), through the node's own x402 "exact" offer.
// The node's 402 lists a Solana option next to escrow. We sign a USDC transfer to the node's payTo with our Solana
// wallet; Telegraph's facilitator pays the network fee, submits it, and the answer comes back with the transaction
// signature in the PAYMENT-RESPONSE header. Each purchase then carries a Solana transaction anyone can open.
import { x402Client, x402HTTPClient } from '@x402/core/client';
import { registerExactSvmScheme } from '@x402/svm/exact/client';
import { toClientSvmSigner } from '@x402/svm';
import { createKeyPairSignerFromBytes } from '@solana/kit';
import { base58 } from '@scure/base';
import { steadyCluster } from './steady.js';

export const isSolana = (network) => String(network || '').startsWith('solana:');
// CAIP-2 ids of Solana's clusters (the first 32 characters of each genesis hash)
const CLUSTERS = { EtWTRABZaYq6iMfeYKouRu166VU2xqa1: 'devnet', '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp': 'mainnet-beta', '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z': 'testnet' };
export const clusterOf = (network) => CLUSTERS[String(network).split(':')[1]] || 'devnet';
export const explorerTx = (sig, network) => `https://explorer.solana.com/tx/${sig}${clusterOf(network) === 'mainnet-beta' ? '' : `?cluster=${clusterOf(network)}`}`;

// steady: optional check from steady.js, asked about each signed payment before it is sent
export async function solanaPayer(secretBase58, { steady = null } = {}) {
  const kp = await createKeyPairSignerFromBytes(base58.decode(secretBase58.trim()));
  const client = new x402Client((version, reqs) => reqs.find((r) => isSolana(r.network)) || null);
  registerExactSvmScheme(client, { signer: toClientSvmSigner(kp) });
  const http = new x402HTTPClient(client);
  return {
    address: kp.address,
    // the node's 402 (headers + parsed body) -> the header to send, the offer chosen and its amount in USD
    // refuse(offer) -> null, or why this offer must not be paid; checked before anything is signed
    async pay(res, body, refuse = () => null) {
      const required = http.getPaymentRequiredResponse((n) => res.headers.get(n), body);
      const offer = (required.accepts || []).find((a) => isSolana(a.network));
      if (!offer) return null;
      const why = refuse({ network: offer.network, costUsd: Number(offer.amount) / 1e6 });
      if (why) return { refused: why };
      const payload = await http.createPaymentPayload(required);
      // signed here, not yet sent: Steady sees the exact transaction the node would submit
      let checked = null;
      if (steady && payload.payload?.transaction) {
        checked = await steady({ wallet: kp.address, transaction: payload.payload.transaction, cluster: steadyCluster(clusterOf(offer.network)) });
        if (checked.verdict === 'block') return { refused: `Steady blocked this payment before it was sent: ${(checked.reasons || []).join('; ') || 'no reason given'}`, network: offer.network, steady: checked };
      }
      const h = http.encodePaymentSignatureHeader(payload);
      // the node reads X-PAYMENT (as for escrow); the x402 v2 name is sent too
      return { headers: { 'X-PAYMENT': Object.values(h)[0], ...h }, network: offer.network, asset: offer.asset, pay_to: offer.payTo, cost_usd: Number(offer.amount) / 1e6, ...(checked && { steady: checked }) };
    },
    // the settled transaction, from the answer's PAYMENT-RESPONSE header (null if the node did not send one)
    settled(res) {
      try { return http.getPaymentSettleResponse((n) => res.headers.get(n)); } catch { return null; }
    },
  };
}
