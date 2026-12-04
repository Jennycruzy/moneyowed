// Which chain a payment offer is on, and whether this setup may pay on it.
// MONEYOWED_NETWORK says which money this setup is meant to spend: "testnet" (the default: test USDC with no value)
// or "mainnet" (real USDC). An offer on the other kind of network is refused before anything is signed, so a test
// setup never spends real money and a mainnet setup never sends real buyers' asks through a test network.
// MONEYOWED_MAX_ASK_USD is the most one answer may cost (default $0.05); a dearer offer is refused, whoever made it.

export const NETWORKS = {
  'eip155:1': { name: 'Ethereum', kind: 'mainnet' },
  'eip155:8453': { name: 'Base', kind: 'mainnet' },
  'eip155:11155111': { name: 'Ethereum Sepolia', kind: 'testnet' },
  'eip155:84532': { name: 'Base Sepolia', kind: 'testnet' },
  'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp': { name: 'Solana', kind: 'mainnet' },
  'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1': { name: 'Solana devnet', kind: 'testnet' },
  'solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z': { name: 'Solana testnet', kind: 'testnet' },
};

export const networkInfo = (id) => NETWORKS[id] || { name: id || 'unknown network', kind: 'unknown' };

export function paymentSettings(env = process.env) {
  const mode = String(env.MONEYOWED_NETWORK || 'testnet').toLowerCase();
  const max = Number(env.MONEYOWED_MAX_ASK_USD || 0.05);
  return { mode: mode === 'mainnet' ? 'mainnet' : 'testnet', modeValid: mode === 'mainnet' || mode === 'testnet', maxAskUsd: Number.isFinite(max) && max > 0 ? max : 0.05 };
}

// null when the offer may be paid; otherwise the reason it is refused (nothing is signed)
export function refuseOffer({ network, costUsd }, { mode, maxAskUsd }) {
  const n = networkInfo(network);
  if (n.kind === 'unknown') return `refused: ${n.name} is not a network this setup knows`;
  if (n.kind !== mode) return `refused: the offer is on ${n.name} (${n.kind}) but this setup pays on ${mode} only (MONEYOWED_NETWORK)`;
  if (!Number.isFinite(costUsd) || costUsd <= 0) return 'refused: the offer does not state a price';
  if (costUsd > maxAskUsd + 1e-9) return `refused: the answer costs $${costUsd.toFixed(4)}, above the $${maxAskUsd.toFixed(2)} limit per answer (MONEYOWED_MAX_ASK_USD)`;
  return null;
}
