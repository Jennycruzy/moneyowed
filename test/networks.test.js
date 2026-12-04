import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Telegraph } from '../src/telegraph.js';
import { refuseOffer, paymentSettings, networkInfo } from '../src/networks.js';

const KEY = '0x' + '11'.repeat(32);
const DEVNET = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
const escrow = (amount = 10000, network = 'eip155:11155111') => ({ scheme: 'escrow', network, payTo: '0x72a70e949362670bf8bcead24efc5b8f950aa08b', extra: { message: `Telegraph Escrow Payment\n\nWallet: {from}\nAmount: ${amount} uUSDC\nNonce: {nonce}\nValid After: {validAfter}\nValid Before: {validBefore}` } });
const res = (status, body) => ({ status, ok: status < 300, headers: new Headers(), json: async () => body, text: async () => JSON.stringify(body) });
const ledger = () => ({ rows: [], spentToday: () => 0, record(p) { this.rows.push(p); } });
const ANSWER = { miner_id: '6198', result: { uptime_pct: 99.36 } };

test('settings: testnet by default, $0.05 per answer by default, nonsense values fall back', () => {
  assert.deepEqual(paymentSettings({}), { mode: 'testnet', modeValid: true, maxAskUsd: 0.05 });
  assert.equal(paymentSettings({ MONEYOWED_NETWORK: 'MAINNET', MONEYOWED_MAX_ASK_USD: '0.02' }).mode, 'mainnet');
  assert.equal(paymentSettings({ MONEYOWED_NETWORK: 'mainet' }).modeValid, false);
  assert.equal(paymentSettings({ MONEYOWED_MAX_ASK_USD: '-1' }).maxAskUsd, 0.05);
  assert.equal(networkInfo('eip155:84532').name, 'Base Sepolia');
});

test('refuseOffer: wrong kind of network, unknown network, no price, too dear', () => {
  const t = { mode: 'testnet', maxAskUsd: 0.05 }, m = { mode: 'mainnet', maxAskUsd: 0.05 };
  assert.equal(refuseOffer({ network: DEVNET, costUsd: 0.01 }, t), null);
  assert.match(refuseOffer({ network: 'eip155:8453', costUsd: 0.01 }, t), /Base \(mainnet\).*testnet only/);
  assert.match(refuseOffer({ network: 'eip155:84532', costUsd: 0.01 }, m), /Base Sepolia \(testnet\).*mainnet only/);
  assert.match(refuseOffer({ network: 'eip155:999', costUsd: 0.01 }, t), /not a network this setup knows/);
  assert.match(refuseOffer({ network: DEVNET, costUsd: NaN }, t), /does not state a price/);
  assert.match(refuseOffer({ network: DEVNET, costUsd: 0.5 }, t), /\$0\.5000, above the \$0\.05 limit/);
  assert.equal(refuseOffer({ network: DEVNET, costUsd: 0.05 }, t), null);
});

test('an escrow offer priced above the limit is not signed or paid, and the refusal is recorded', async () => {
  let n = 0;
  const fetchImpl = async (url, init) => { n++; assert.equal(init.headers['X-PAYMENT'], undefined); return res(402, { accepts: [escrow(500000)] }); };
  const L = ledger();
  const p = await new Telegraph({ privateKey: KEY, ledger: L, fetchImpl, solana: null }).ask({ intent: 'SLA_COMPLIANCE_GENERAL', query: 'q' });
  assert.equal(n, 1); assert.equal(p.paid, false); assert.equal(p.cost_usd, 0);
  assert.match(p.error, /\$0\.5000, above the \$0\.05 limit/); assert.equal(L.rows.length, 1);
});

test('a mainnet setup refuses the testnet escrow; a testnet setup pays it', async () => {
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, { accepts: [escrow()] }) : res(200, ANSWER));
  const main = await new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: null, payment: { mode: 'mainnet', maxAskUsd: 0.05 } }).ask({ intent: 'X', query: 'q' });
  assert.equal(main.paid, false); assert.match(main.error, /Ethereum Sepolia \(testnet\).*mainnet only/); assert.equal(n, 1);
  n = 0;
  const test_ = await new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: null }).ask({ intent: 'X', query: 'q' });
  assert.equal(test_.paid, true); assert.equal(n, 2);
});

test('the Solana payer is asked to refuse before signing; a refused Solana offer falls back to escrow with the reason', async () => {
  let signed = false;
  const payer = { address: 'So1', pay: async (r, b, refuse) => { const why = refuse({ network: DEVNET, costUsd: 0.2 }); if (why) return { refused: why }; signed = true; return null; }, settled: () => null };
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, { accepts: [{ scheme: 'exact', network: DEVNET }, escrow()] }) : res(200, ANSWER));
  const p = await new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: payer }).ask({ intent: 'X', query: 'q' });
  assert.equal(signed, false); assert.equal(p.payment.scheme, 'escrow'); assert.equal(p.paid, true);
  assert.match(p.payment.solana_error, /\$0\.2000, above the \$0\.05 limit/);
});
