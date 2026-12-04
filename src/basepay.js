// Paying Telegraph in USDC on Base (Base Sepolia today), through the node's own x402 "exact" offer.
// The wallet signs a USDC transferWithAuthorization (EIP-3009) for exactly the price; Telegraph's facilitator submits
// it and pays the gas, so the wallet needs only USDC. The answer comes back with the transaction hash.
import { x402Client, x402HTTPClient } from '@x402/core/client';
import { registerExactEvmScheme } from '@x402/evm/exact/client';
import { privateKeyToAccount } from 'viem/accounts';

export const isBase = (network) => network === 'eip155:84532' || network === 'eip155:8453';
export const baseExplorerTx = (hash, network) => `https://${network === 'eip155:8453' ? '' : 'sepolia.'}basescan.org/tx/${hash}`;

export async function basePayer(privateKeyHex) {
  const account = privateKeyToAccount(privateKeyHex.trim());
  const client = new x402Client((version, reqs) => reqs.find((r) => r.scheme === 'exact' && isBase(r.network)) || null);
  registerExactEvmScheme(client, { signer: account });
  const http = new x402HTTPClient(client);
  return {
    kind: 'base',
    address: account.address,
    explorerTx: baseExplorerTx,
    // refuse(offer) -> null, or why this offer must not be paid; checked before anything is signed
    async pay(res, body, refuse = () => null) {
      const required = http.getPaymentRequiredResponse((n) => res.headers.get(n), body);
      const offer = (required.accepts || []).find((a) => a.scheme === 'exact' && isBase(a.network));
      if (!offer) return null;
      const why = refuse({ network: offer.network, costUsd: Number(offer.amount) / 1e6 });
      if (why) return { refused: why };
      const payload = await http.createPaymentPayload({ ...required, accepts: [offer] });
      const h = http.encodePaymentSignatureHeader(payload);
      return { headers: { 'X-PAYMENT': Object.values(h)[0], ...h }, network: offer.network, asset: offer.asset, pay_to: offer.payTo, cost_usd: Number(offer.amount) / 1e6 };
    },
    settled(res) {
      try { return http.getPaymentSettleResponse((n) => res.headers.get(n)); } catch { return null; }
    },
  };
}
