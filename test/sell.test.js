import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpDir } from './tmpdir.js';
import { x402Client, x402HTTPClient } from '@x402/core/client';
import { registerExactEvmScheme } from '@x402/evm/exact/client';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { createSeller, sellSettings } from '../src/sell.js';

// A facilitator that says what the public one says it supports, and settles without a chain.
const calls = [];
const facilitator = {
  async getSupported() { return { kinds: [{ x402Version: 2, scheme: 'exact', network: 'eip155:84532' }, { x402Version: 2, scheme: 'exact', network: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', extra: { feePayer: 'CKPKJWNdJEqa81x7CkZ14BVPiY6y16Sxs7owznqtWYp5' } }], extensions: [], signers: {} }; },
  async verify(p, r) { calls.push('verify'); return p.payload?.signature ? { isValid: true, payer: p.payload.authorization.from } : { isValid: false, invalidReason: 'no signature' }; },
  async settle(p, r) { calls.push('settle'); return { success: true, transaction: '0x' + 'ab'.repeat(32), network: r.network, payer: p.payload.authorization.from }; },
};
const SELL_TO = '0x2d87B538e3beD8C9c44Df502B3a816D76da09A31';
globalThis.__moneyowedSeller = await createSeller({ mode: 'testnet', price: '$0.05', payTo: { base: SELL_TO, solana: '6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x' } }, { facilitatorClient: facilitator });
globalThis.__moneyowedRenewalSeller = await createSeller({ mode: 'testnet', price: '$0.25', payTo: { base: SELL_TO, solana: '6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x' } }, { facilitatorClient: facilitator });

const DATA = tmpDir('moneyowed-sell-');
process.env.MONEYOWED_DATA = DATA;
fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'sla'), path.join(DATA, 'sla'), { recursive: true });
const { writeIncidents } = await import('../src/store.js');
writeIncidents('github', { source: 'statuspage', coverage_from: '2025-10-01T00:00:00.000Z', components: [], incidents: [] });
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
process.env.MONEYOWED_STAMP = 'off';
delete process.env.TELEGRAPH_PRIVATE_KEY;
const { default: server } = await import('../src/server.js');
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const base = `http://127.0.0.1:${process.env.PORT}`;
after(() => server.close());
const URL_ = `${base}/x402/check?vendor=github&plan=enterprise-cloud&period=2026-Q3&spend=6000`;

test('unpaid: 402 with a $0.05 USDC offer on Base Sepolia and on Solana devnet', async () => {
  const r = await fetch(URL_);
  assert.equal(r.status, 402);
  const body = await r.json();
  assert.ok(r.headers.get('payment-required'));
  assert.deepEqual(body.accepts.map((a) => [a.network, a.amount]), [['eip155:84532', '50000'], ['solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', '50000']]);
  assert.equal(body.accepts[0].payTo, SELL_TO);
});

test('a check that cannot be answered is refused before any offer', async () => {
  const r = await fetch(`${base}/x402/check?vendor=nobody&period=2026-11`);
  assert.equal(r.status, 400);
});

test('an x402 buyer pays on Base, gets the result and its proof, and the sale is listed', async () => {
  const buyer = privateKeyToAccount(generatePrivateKey());
  const client = new x402Client(); registerExactEvmScheme(client, { signer: buyer });
  const http = new x402HTTPClient(client);
  const r402 = await fetch(URL_);
  const required = http.getPaymentRequiredResponse((n) => r402.headers.get(n), await r402.json());
  const payload = await http.createPaymentPayload(required);
  const r = await fetch(URL_, { headers: http.encodePaymentSignatureHeader(payload) });
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.ok(out.code && out.services.length);
  assert.equal(out.sale.payer, buyer.address);
  assert.match(out.sale.url, /^https:\/\/sepolia\.basescan\.org\/tx\/0x/);
  assert.ok(r.headers.get('payment-response'));
  assert.deepEqual(calls.slice(-2), ['verify', 'settle']);
  const proof = await fetch(`${base}${out.proof}`);
  assert.equal(proof.status, 200);
  const sales = await (await fetch(`${base}/sales.json`)).json();
  assert.equal(sales[0].check_id, out.id); assert.equal(sales[0].amount_usd, 0.05); assert.equal(sales[0].network, 'eip155:84532');
});

test('a bad payment is answered with a fresh 402 and nothing is settled', async () => {
  const n = calls.filter((c) => c === 'settle').length;
  const r = await fetch(URL_, { headers: { 'PAYMENT-SIGNATURE': 'not-a-payment' } });
  assert.equal(r.status, 402);
  assert.match((await r.json()).error, /could not be read/);
  assert.equal(calls.filter((c) => c === 'settle').length, n);
});

test('sell settings take the pay-to wallets from the keys and stay off without them', async () => {
  assert.equal((await sellSettings({})).on, false);
  const s = await sellSettings({ TELEGRAPH_PRIVATE_KEY: generatePrivateKey(), MONEYOWED_SELL_PRICE: '0.1' });
  assert.equal(s.on, true); assert.equal(s.price, '$0.10'); assert.match(s.payTo.base, /^0x/);
  assert.equal((await sellSettings({ MONEYOWED_SELL_BASE: SELL_TO, MONEYOWED_SELL: 'off' })).on, false);
});

const RENEW = `${base}/x402/renewal/github?spend=6000`;

test('renewal pack: unpaid is a 402 at $0.25, an unknown vendor is refused before any price', async () => {
  const r = await fetch(RENEW);
  assert.equal(r.status, 402);
  const body = await r.json();
  assert.deepEqual(body.accepts.map((a) => a.amount), ['250000', '250000']);
  assert.match(body.resource.description, /Renewal pack: GitHub/);
  assert.equal((await fetch(`${base}/x402/renewal/nobody`)).status, 400);
  assert.equal((await fetch(`${base}/x402/renewal/github?spend=-5`)).status, 400);
});

test('renewal pack: a paid buyer gets every period as a saved check with its proof, and the sale is listed as a pack', async () => {
  const buyer = privateKeyToAccount(generatePrivateKey());
  const client = new x402Client(); registerExactEvmScheme(client, { signer: buyer });
  const http = new x402HTTPClient(client);
  const r402 = await fetch(RENEW);
  const payload = await http.createPaymentPayload(http.getPaymentRequiredResponse((n) => r402.headers.get(n), await r402.json()));
  const r = await fetch(RENEW, { headers: http.encodePaymentSignatureHeader(payload) });
  assert.equal(r.status, 200);
  const out = await r.json();
  const held = out.rows.filter((x) => !x.note);
  assert.ok(held.length >= 1);
  for (const row of held) {
    assert.match(row.check, /^\/check\/[\w-]+$/);
    const proof = await fetch(`${base}${row.proof}`);
    assert.equal(proof.status, 200);
  }
  assert.deepEqual(calls.slice(-2), ['verify', 'settle']);
  assert.equal(out.sale.amount_usd, 0.25);
  const sales = await (await fetch(`${base}/sales.json`)).json();
  assert.equal(sales[0].product, 'renewal'); assert.equal(sales[0].vendor, 'github'); assert.equal(sales[0].amount_usd, 0.25);
  const pricing = await (await fetch(`${base}/pricing`)).text();
  assert.match(pricing, /Renewal packs sold over x402 \(\$0\.25\)<\/td><td class="num mono">1<\/td><td class="num mono">\$0\.25/);
});
