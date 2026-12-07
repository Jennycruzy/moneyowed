// A proof file's fingerprint, written to Solana so anyone can see what it said, and when.
// Vendors can edit their status history after an outage. Each check's proof file (the vendor records, the SLA text
// and the decision) has a SHA-256 fingerprint; MONEY OWED writes that fingerprint to Solana in a memo transaction as
// soon as the check is made. Later, anyone can recompute the fingerprint of the proof file and compare it with the
// memo and the block time on chain: `moneyowed verify proof.json --stamp <transaction>`.
// SOLANA_STAMP_KEY (or SOLANA_PRIVATE_KEY) pays the network fee, about 0.000005 SOL a stamp; it needs SOL, not USDC.
import {
  address, appendTransactionMessageInstruction, createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  getBase64EncodedWireTransaction, getSignatureFromTransaction, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from '@solana/kit';
import { base58 } from '@scure/base';
import { steadyFromEnv, steadyCluster } from './steady.js';

export const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
export const STAMP_RPC = { devnet: 'https://api.devnet.solana.com', 'mainnet-beta': 'https://api.mainnet-beta.solana.com' };
export const memoFor = (checkId, sha) => `moneyowed proof sha256:${sha} check:${checkId}`;
export const parseMemo = (text) => { const m = /moneyowed proof sha256:([0-9a-f]{64}) check:([\w-]+)/.exec(String(text || '')); return m ? { sha256: m[1], check_id: m[2] } : null; };
export const stampExplorer = (sig, cluster = 'devnet') => `https://explorer.solana.com/tx/${sig}${cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`}`;

export function stampSettings(env = process.env) {
  const secret = env.SOLANA_STAMP_KEY || env.SOLANA_PRIVATE_KEY || null;
  const cluster = String(env.MONEYOWED_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet-beta' : 'devnet';
  return { on: Boolean(secret) && env.MONEYOWED_STAMP !== 'off', secret, cluster, rpc: env.SOLANA_RPC || STAMP_RPC[cluster], steady: steadyFromEnv(env) };
}

// Build and sign the memo transaction; returns { signature, wire } (base64). Sends nothing.
export async function signStamp({ secret, memo, blockhash }) {
  const signer = await createKeyPairSignerFromBytes(base58.decode(secret.trim()));
  const ix = { programAddress: address(MEMO_PROGRAM), accounts: [], data: new TextEncoder().encode(memo) };
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m), (m) => appendTransactionMessageInstruction(ix, m));
  const tx = await signTransactionMessageWithSigners(msg);
  return { signature: getSignatureFromTransaction(tx), wire: getBase64EncodedWireTransaction(tx), payer: signer.address };
}

const rpcCall = async (fetchImpl, rpc, method, params) => {
  const r = await fetchImpl(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
};

// Write the memo and wait until it is confirmed. Returns { signature, url, cluster, slot, steady }.
export async function stamp({ checkId, sha256, settings = stampSettings(), fetchImpl = fetch, waitMs = 45000 }) {
  if (!settings.on) throw new Error('stamping is off: set SOLANA_STAMP_KEY (or SOLANA_PRIVATE_KEY)');
  const { value: { blockhash, lastValidBlockHeight } } = await rpcCall(fetchImpl, settings.rpc, 'getLatestBlockhash', [{ commitment: 'confirmed' }]);
  const { signature, wire, payer } = await signStamp({ secret: settings.secret, memo: memoFor(checkId, sha256), blockhash: { blockhash, lastValidBlockHeight: BigInt(lastValidBlockHeight) } });
  // Steady tries the signed stamp on Solana without sending it; a block means it is never sent
  const steady = settings.steady ? await settings.steady({ wallet: payer, transaction: wire, cluster: steadyCluster(settings.cluster) }) : null;
  if (steady?.verdict === 'block') { const e = new Error(`Steady blocked the stamp before it was sent: ${(steady.reasons || []).join('; ') || 'no reason given'}`); e.steady = steady; throw e; }
  await rpcCall(fetchImpl, settings.rpc, 'sendTransaction', [wire, { encoding: 'base64', preflightCommitment: 'confirmed' }]);
  const t0 = Date.now();
  while (Date.now() - t0 < waitMs) {
    const st = (await rpcCall(fetchImpl, settings.rpc, 'getSignatureStatuses', [[signature]])).value[0];
    if (st?.err) throw new Error(`stamp failed on chain: ${JSON.stringify(st.err)}`);
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return { signature, url: stampExplorer(signature, settings.cluster), cluster: settings.cluster, slot: st.slot, payer, ...(steady && { steady }) };
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  throw new Error(`stamp ${signature} not confirmed within ${waitMs / 1000} s`);
}

// Read a stamp back from chain: the memo it carries and when its block was made. Needs no key.
export async function readStamp({ signature, rpc = STAMP_RPC.devnet, fetchImpl = fetch }) {
  const tx = await rpcCall(fetchImpl, rpc, 'getTransaction', [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
  if (!tx) return null;
  const ixs = tx.transaction?.message?.instructions || [];
  const memoIx = ixs.find((i) => i.programId === MEMO_PROGRAM || i.program === 'spl-memo');
  const text = typeof memoIx?.parsed === 'string' ? memoIx.parsed : (tx.meta?.logMessages || []).find((l) => l.includes('moneyowed proof')) || '';
  return { ...parseMemo(text), memo: text, block_time: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null, slot: tx.slot, ok: !tx.meta?.err };
}
