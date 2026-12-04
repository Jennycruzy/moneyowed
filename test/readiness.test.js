import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readiness } from '../src/readiness.js';

const ESCROW = { scheme: 'escrow', network: 'eip155:11155111', extra: { message: 'Amount: 10000 uUSDC' } };
const SOL = { scheme: 'exact', network: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', amount: '10000' };
const json = (status, body) => ({ status, ok: status < 300, json: async () => body });
const node = (accepts, usdc = 19.78) => async (url) => (url.includes('/v1/ask') ? json(402, { accepts }) : json(200, { result: { value: [{ account: { data: { parsed: { info: { tokenAmount: { uiAmount: usdc } } } } } }] } }));
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mo-ready-'));
const level = (r, name) => r.checks.find((c) => c.name === name)?.level;

test('testnet with defaults and no keys: ready, with a warning that second opinions are off', async () => {
  const r = await readiness({ env: {}, fetchImpl: node([SOL, ESCROW]), cwd: dir(), home: dir() });
  assert.equal(r.ok, true); assert.equal(r.mode, 'testnet');
  assert.equal(level(r, 'Payment network'), 'ok'); assert.equal(level(r, 'Telegraph key'), 'WARN');
});

test('mainnet while Telegraph offers only testnet: not ready, and the fix says stay on testnet', async () => {
  const r = await readiness({ env: { MONEYOWED_NETWORK: 'mainnet' }, fetchImpl: node([SOL, ESCROW]), cwd: dir(), home: dir() });
  assert.equal(r.ok, false);
  const c = r.checks.find((x) => x.name === 'Payment network');
  assert.equal(c.level, 'FAIL'); assert.match(c.fix, /stay on MONEYOWED_NETWORK=testnet/);
  assert.equal(level(r, 'Spending limits'), 'WARN');
});

test('limits that do not nest, a bad key, a readable key file and a price above the limit all fail or warn', async () => {
  const home = dir(); fs.writeFileSync(path.join(home, '.env'), 'X=1'); fs.chmodSync(path.join(home, '.env'), 0o644);
  const r = await readiness({ env: { LIMIT_PER_USER_USD: '5', LIMIT_DAILY_USD: '1', TELEGRAPH_PRIVATE_KEY: 'abc', MONEYOWED_MAX_ASK_USD: '0.001' }, fetchImpl: node([SOL]), cwd: dir(), home });
  assert.equal(level(r, 'Spending limits'), 'FAIL'); assert.equal(level(r, 'Telegraph key'), 'FAIL');
  assert.equal(level(r, 'Key file'), 'WARN'); assert.equal(level(r, 'Price per answer'), 'FAIL');
});

test('Solana payer: low balance warns with the faucet; a node that is down fails', async () => {
  const r = await readiness({ env: { TELEGRAPH_PAY: 'solana', SOLANA_PRIVATE_KEY: 'x' }, solanaAddress: 'So1', fetchImpl: node([SOL], 0.05), cwd: dir(), home: dir() });
  const b = r.checks.find((c) => c.name === 'Solana balance');
  assert.equal(b.level, 'WARN'); assert.match(b.detail, /about 5 answers/); assert.match(b.fix, /faucet\.circle\.com/);
  const down = await readiness({ env: {}, fetchImpl: async () => { throw new Error('ECONNREFUSED'); }, cwd: dir(), home: dir() });
  assert.equal(level(down, 'Telegraph node'), 'FAIL'); assert.equal(down.ok, false);
});

test('Base payer: the escrow key is used when BASE_PRIVATE_KEY is unset, and an empty wallet warns with the faucet', async () => {
  const BASE = { scheme: 'exact', network: 'eip155:84532', amount: '10000' };
  const fetchImpl = async (url) => (url.includes('/v1/ask') ? json(402, { accepts: [BASE] }) : json(200, { result: '0x0' }));
  const r = await readiness({ env: { TELEGRAPH_PAY: 'base', TELEGRAPH_PRIVATE_KEY: '0x' + '11'.repeat(32) }, fetchImpl, cwd: dir(), home: dir() });
  const k = r.checks.find((c) => c.name === 'Base key'), b = r.checks.find((c) => c.name === 'Base balance');
  assert.equal(k.level, 'ok'); assert.match(k.detail, /\(the escrow key\)/);
  assert.equal(b.level, 'WARN'); assert.match(b.detail, /^0 USDC/); assert.match(b.fix, /Base Sepolia/);
});
