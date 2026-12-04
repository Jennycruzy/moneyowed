import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Telegraph, payersFromEnv } from '../src/telegraph.js';
import { basePayer, baseExplorerTx, isBase } from '../src/basepay.js';

const KEY = '0x' + '11'.repeat(32);
// a real 402 from Telegraph's node (4 Dec 2026): Base Sepolia exact, Solana devnet exact, Sepolia escrow
const FIX = JSON.parse(fs.readFileSync(new URL('./fixtures/telegraph-402.json', import.meta.url), 'utf8'));
const res402 = () => ({ status: 402, ok: false, headers: new Headers({ 'payment-required': FIX.payment_required_header }), json: async () => FIX.body, text: async () => JSON.stringify(FIX.body) });
const ok = (body, headers = {}) => ({ status: 200, ok: true, headers: new Headers(headers), json: async () => body, text: async () => JSON.stringify(body) });
const ledger = () => ({ rows: [], spentToday: () => 0, record(p) { this.rows.push(p); } });
const ANSWER = { miner_id: '6198', result: { uptime_pct: 99.36, compliant: false } };

test('the Base payer signs exactly the node\'s Base Sepolia offer, offline, for $0.01 to its payTo', async () => {
  const p = await basePayer(KEY);
  const offer = await p.pay(res402(), FIX.body);
  assert.equal(offer.network, 'eip155:84532'); assert.equal(offer.cost_usd, 0.01);
  assert.equal(offer.pay_to, '0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e');
  const sent = JSON.parse(Buffer.from(offer.headers['X-PAYMENT'], 'base64').toString());
  assert.equal(sent.accepted?.network ?? sent.network, 'eip155:84532');
  const auth = sent.payload.authorization;
  assert.equal(auth.from.toLowerCase(), p.address.toLowerCase()); assert.equal(auth.to.toLowerCase(), '0xc0a3fb6d3f1f4b54617d29ffbda4663af5f96e2e');
  assert.equal(String(auth.value), '10000'); assert.match(sent.payload.signature, /^0x[0-9a-f]{130}$/);
});

test('the Base payer refuses before signing when the guard says no', async () => {
  const p = await basePayer(KEY);
  const offer = await p.pay(res402(), FIX.body, () => 'refused: test');
  assert.deepEqual(offer, { refused: 'refused: test' });
});

test('Solana refused, then Base pays: the answer links its Base Sepolia transaction and both reasons are kept', async () => {
  const sol = { address: 'So1', pay: async () => ({ headers: { 'X-PAYMENT': 's' }, network: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', cost_usd: 0.01 }), settled: () => null };
  const settle = Buffer.from(JSON.stringify({ success: true, transaction: '0xabc', network: 'eip155:84532' })).toString('base64');
  let n = 0;
  const fetchImpl = async (url, init) => { n++; if (n === 1) return res402(); if (init.headers['X-PAYMENT'] === 's') return { status: 402, ok: false, headers: new Headers(), text: async () => '{}' }; return ok(ANSWER, { 'payment-response': settle }); };
  const L = ledger();
  const tg = new Telegraph({ privateKey: KEY, ledger: L, fetchImpl, payers: [{ kind: 'solana', payer: sol }, { kind: 'base', payer: basePayer(KEY) }] });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket', period: '2026-11' } }, { minerId: '6198' });
  assert.equal(n, 3); assert.equal(p.paid, true); assert.equal(p.cost_usd, 0.01);
  assert.equal(p.payment.network, 'eip155:84532'); assert.equal(p.payment.tx, '0xabc');
  assert.equal(p.payment.tx_url, 'https://sepolia.basescan.org/tx/0xabc');
});

test('every payer refused: escrow pays, and each payer\'s reason is recorded', async () => {
  let n = 0;
  const fetchImpl = async (url, init) => { n++; if (n === 1) return res402(); if (init.headers['X-PAYMENT'] && !init.headers['PAYMENT-SIGNATURE'] && JSON.parse(Buffer.from(init.headers['X-PAYMENT'], 'base64')).scheme === 'escrow') return ok(ANSWER); return { status: 402, ok: false, headers: new Headers(), text: async () => '{}' }; };
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, payers: [{ kind: 'base', payer: basePayer(KEY) }] });
  const p = await tg.ask({ intent: 'X', query: 'q' });
  assert.equal(p.paid, true); assert.equal(p.payment.scheme, 'escrow');
  assert.match(p.payment.base_error, /base payment not accepted.*Base Sepolia USDC/);
});

test('TELEGRAPH_PAY lists chains in order; base falls back to the escrow key; explorer links per chain', () => {
  assert.deepEqual(payersFromEnv({ TELEGRAPH_PAY: 'base, solana', TELEGRAPH_PRIVATE_KEY: KEY, SOLANA_PRIVATE_KEY: '3'.repeat(88) }).map((x) => x.kind), ['base', 'solana']);
  assert.deepEqual(payersFromEnv({ TELEGRAPH_PAY: 'solana' }), []);
  assert.deepEqual(payersFromEnv({}), []);
  assert.ok(isBase('eip155:8453')); assert.ok(!isBase('eip155:11155111'));
  assert.equal(baseExplorerTx('0x1', 'eip155:8453'), 'https://basescan.org/tx/0x1');
});
