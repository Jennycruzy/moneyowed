// A vendor bill paid in USDC: the customer gives the payment's transaction, and the bill is read from the chain itself
// (amount, payer, payee, time), on Base, Ethereum or Solana. USDC is counted at $1, its redemption value; no price is
// bought. The credit is then owed in USDC, back to the wallet that paid.
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export const USDC_CHAINS = {
  mainnet: {
    base: { name: 'Base', kind: 'evm', rpc: 'https://mainnet.base.org', token: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', tx: (h) => `https://basescan.org/tx/${h}` },
    ethereum: { name: 'Ethereum', kind: 'evm', rpc: 'https://ethereum-rpc.publicnode.com', token: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', tx: (h) => `https://etherscan.io/tx/${h}` },
    solana: { name: 'Solana', kind: 'solana', rpc: 'https://api.mainnet-beta.solana.com', token: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', tx: (h) => `https://explorer.solana.com/tx/${h}` },
  },
  testnet: {
    base: { name: 'Base Sepolia', kind: 'evm', rpc: 'https://sepolia.base.org', token: '0x036cbd53842c5426634e7929541ec2318f3dcf7e', tx: (h) => `https://sepolia.basescan.org/tx/${h}` },
    ethereum: { name: 'Ethereum Sepolia', kind: 'evm', rpc: 'https://ethereum-sepolia-rpc.publicnode.com', token: '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238', tx: (h) => `https://sepolia.etherscan.io/tx/${h}` },
    solana: { name: 'Solana devnet', kind: 'solana', rpc: 'https://api.devnet.solana.com', token: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU', tx: (h) => `https://explorer.solana.com/tx/${h}?cluster=devnet` },
  },
};

export class PaymentReadError extends Error { constructor(m) { super(m); this.code = 'BAD_INPUT'; } }

const mode = (env = process.env) => (String(env.MONEYOWED_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet');

// A public RPC can be slow, rate-limited or down; the customer gets a plain reason, never a server error.
async function rpc(c, method, params, fetchImpl) {
  let j;
  try {
    const r = await fetchImpl(c.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    j = await r.json();
  } catch {
    throw new PaymentReadError(`${c.name} could not be reached to read the payment just now; please try again in a minute`);
  }
  if (j?.error) throw new PaymentReadError(`${c.name} did not return the payment (${j.error.message || 'RPC error'}); please try again in a minute`);
  return j?.result;
}

// -> { chain, chain_name, tx, url, amount, from, to, block_time, token }
export async function readUsdcPayment({ chain, tx, env = process.env, fetchImpl = fetch }) {
  const c = USDC_CHAINS[mode(env)][String(chain || '').toLowerCase()];
  if (!c) throw new PaymentReadError('paid_chain must be base, ethereum or solana');
  const h = String(tx || '').trim();
  if (c.kind === 'evm') {
    if (!/^0x[0-9a-fA-F]{64}$/.test(h)) throw new PaymentReadError(`that is not a ${c.name} transaction hash (0x and 64 hex characters)`);
    const rc = await rpc(c, 'eth_getTransactionReceipt', [h], fetchImpl);
    if (!rc) throw new PaymentReadError(`transaction not found on ${c.name}`);
    if (rc.status !== '0x1') throw new PaymentReadError(`that ${c.name} transaction failed on chain`);
    const logs = rc.logs.filter((l) => l.address.toLowerCase() === c.token && l.topics[0] === TRANSFER);
    if (!logs.length) throw new PaymentReadError(`no USDC transfer in that ${c.name} transaction`);
    const l = logs.reduce((a, b) => (BigInt(b.data) > BigInt(a.data) ? b : a)); // the payment is the largest USDC transfer in it
    const blk = await rpc(c, 'eth_getBlockByNumber', [rc.blockNumber, false], fetchImpl);
    return { chain, chain_name: c.name, tx: h, url: c.tx(h), token: c.token, amount: Number(BigInt(l.data)) / 1e6,
      from: `0x${l.topics[1].slice(26)}`, to: `0x${l.topics[2].slice(26)}`, block_time: new Date(Number(BigInt(blk.timestamp)) * 1000).toISOString() };
  }
  if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(h)) throw new PaymentReadError('that is not a Solana transaction signature');
  const t = await rpc(c, 'getTransaction', [h, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }], fetchImpl);
  if (!t) throw new PaymentReadError(`transaction not found on ${c.name}`);
  if (t.meta?.err) throw new PaymentReadError(`that ${c.name} transaction failed on chain`);
  const bal = (list) => Object.fromEntries((list || []).filter((b) => b.mint === c.token).map((b) => [b.owner, Number(b.uiTokenAmount.amount) / 1e6]));
  const pre = bal(t.meta.preTokenBalances), post = bal(t.meta.postTokenBalances);
  const owners = [...new Set([...Object.keys(pre), ...Object.keys(post)])].map((o) => ({ o, d: Math.round(((post[o] || 0) - (pre[o] || 0)) * 1e6) / 1e6 }));
  const payer = owners.filter((x) => x.d < 0).sort((a, b) => a.d - b.d)[0], payee = owners.filter((x) => x.d > 0).sort((a, b) => b.d - a.d)[0];
  if (!payer || !payee) throw new PaymentReadError(`no USDC transfer in that ${c.name} transaction`);
  return { chain, chain_name: c.name, tx: h, url: c.tx(h), token: c.token, amount: payee.d, from: payer.o, to: payee.o, block_time: t.blockTime ? new Date(t.blockTime * 1000).toISOString() : null };
}

// the result's paid_in when the bill was USDC (with or without a transaction)
export function usdcQuote(payment) {
  return { price_usd: 1, source: 'USDC counted at $1, its redemption value; no price bought', ...(payment && { payment }) };
}
