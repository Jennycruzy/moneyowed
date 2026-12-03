import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Telegraph } from '../src/telegraph.js';
import { explorerTx, clusterOf, isSolana } from '../src/solanapay.js';

const KEY = '0x' + '11'.repeat(32);
const DEVNET = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
const ESCROW = { scheme: 'escrow', network: 'eip155:11155111', payTo: '0x72a70e949362670bf8bcead24efc5b8f950aa08b', extra: { message: 'Telegraph Escrow Payment\n\nWallet: {from}\nAmount: 10000 uUSDC\nNonce: {nonce}\nValid After: {validAfter}\nValid Before: {validBefore}' } };
const CHALLENGE = { error: 'payment required', accepts: [{ scheme: 'exact', network: DEVNET, payTo: 'G53EbeTZSNsAn7bj6iMFUQnq3zpDdEbHhKkPRywo8bix', price: '$0.01' }, ESCROW] };
const ANSWER = { miner_id: '6198', miner_name: 'MONEY OWED Contract SLA Check', result: { service: 'Bitbucket', uptime_pct: 99.3618, sla_target_pct: 99.9, compliant: false, period: '2026-11' } };
const res = (status, body, headers = {}) => ({ status, ok: status < 300, headers: new Headers(headers), json: async () => body, text: async () => JSON.stringify(body) });
const ledger = () => { const rows = []; return { rows, spentToday: () => 0, record: (p) => rows.push(p) }; };
const payer = (seen) => ({
  address: '6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x',
  pay: async () => ({ headers: { 'X-PAYMENT': 'c29s', 'PAYMENT-SIGNATURE': 'c29s' }, network: DEVNET, asset: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU', pay_to: 'G53EbeTZSNsAn7bj6iMFUQnq3zpDdEbHhKkPRywo8bix', cost_usd: 0.01 }),
  settled: () => ({ success: true, transaction: '5SoLtx' }),
});

test('a Solana payment: the answer comes back with its transaction, and escrow is never touched', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push(init.headers); return calls.length === 1 ? res(402, CHALLENGE) : res(200, ANSWER); };
  const L = ledger();
  const tg = new Telegraph({ privateKey: KEY, ledger: L, fetchImpl, solana: payer() });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket premium', period: '2026-11' } }, { minerId: '6198' });
  assert.equal(calls.length, 2); assert.equal(calls[1]['X-PAYMENT'], 'c29s');
  assert.equal(p.paid, true); assert.equal(p.cost_usd, 0.01); assert.equal(p.from, '6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x');
  assert.deepEqual([p.payment.scheme, p.payment.network, p.payment.tx], ['exact', DEVNET, '5SoLtx']);
  assert.equal(p.payment.tx_url, 'https://explorer.solana.com/tx/5SoLtx?cluster=devnet');
  assert.equal(L.rows.length, 1); assert.equal(p.answer.compliant, false);
});

test('Solana refused (unfunded wallet): the same ask is paid through escrow, and why is recorded', async () => {
  let n = 0;
  const fetchImpl = async (url, init) => { n++; if (n === 1) return res(402, CHALLENGE); if (n === 2) return res(402, { error: 'payment required' }); assert.ok(init.headers['X-PAYMENT']); return res(200, ANSWER); };
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: payer() });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket premium', period: '2026-11' } }, { minerId: '6198' });
  assert.equal(n, 3); assert.equal(p.paid, true);
  assert.equal(p.payment.scheme, 'escrow');
  assert.match(p.payment.solana_error, /not accepted \(HTTP 402.*devnet USDC/);
  assert.match(p.from, /^0x[0-9a-f]{40}$/);
});

test('a Solana payer that cannot start (bad key) falls back to escrow', async () => {
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, CHALLENGE) : res(200, ANSWER));
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: Promise.reject(new Error('bad Solana key')) });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'jira', period: '2026-07' } });
  assert.equal(p.payment.scheme, 'escrow'); assert.match(p.payment.solana_error, /bad Solana key/);
});

test('without a Solana payer nothing changes: escrow as before', async () => {
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, CHALLENGE) : res(200, ANSWER));
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: null });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'jira', period: '2026-07' } });
  assert.equal(n, 2); assert.equal(p.payment.scheme, 'escrow'); assert.equal(p.payment.solana_error, undefined);
});

test('explorer links by cluster', () => {
  assert.equal(clusterOf(DEVNET), 'devnet'); assert.ok(isSolana(DEVNET)); assert.ok(!isSolana('eip155:84532'));
  assert.equal(explorerTx('abc', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'), 'https://explorer.solana.com/tx/abc');
});

test('a miner error after a Solana payment is recorded, not charged, and not asked again through escrow', async () => {
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, CHALLENGE) : res(500, { error: "miner error 400 [unsupported_service]: unsupported service 'bitbucket'" }));
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: payer() });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket', period: '2026-11' } }, { minerId: '7410311' });
  assert.equal(n, 2); assert.equal(p.paid, false); assert.equal(p.cost_usd, 0); assert.equal(p.status, 500);
  assert.match(p.error, /unsupported service/); assert.equal(p.payment.scheme, 'exact');
});
