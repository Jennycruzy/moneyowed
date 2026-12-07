import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { base58 } from '@scure/base';
import { memoFor, parseMemo, signStamp, stamp, readStamp, stampSettings, MEMO_PROGRAM } from '../src/stamp.js';

const SHA = crypto.createHash('sha256').update('proof').digest('hex');
function secret() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  return base58.encode(Buffer.concat([privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32), publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)]));
}
const BH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1EtWTRABZaYq';

test('the memo names the fingerprint and the check, and reads back', () => {
  const m = memoFor('DzsryPBl', SHA);
  assert.equal(m, `moneyowed proof sha256:${SHA} check:DzsryPBl`);
  assert.deepEqual(parseMemo(`Program log: Memo (len 99): "${m}"`), { sha256: SHA, check_id: 'DzsryPBl' });
  assert.equal(parseMemo('something else'), null);
});

test('signing is offline: the transaction carries the memo and is signed by the payer', async () => {
  const s = await signStamp({ secret: secret(), memo: memoFor('a1', SHA), blockhash: { blockhash: BH, lastValidBlockHeight: 10n } });
  assert.ok(Buffer.from(s.wire, 'base64').includes(Buffer.from(memoFor('a1', SHA))));
  assert.ok(Buffer.from(s.wire, 'base64').includes(Buffer.from(base58.decode(MEMO_PROGRAM))));
  assert.match(s.signature, /^[1-9A-HJ-NP-Za-km-z]{86,88}$/);
});

test('stamp sends the signed memo and returns once it is confirmed', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    const { method, params } = JSON.parse(init.body); seen.push(method);
    const result = method === 'getLatestBlockhash' ? { value: { blockhash: BH, lastValidBlockHeight: 100 } }
      : method === 'sendTransaction' ? 'sig' : { value: [seen.filter((m) => m === 'getSignatureStatuses').length < 2 ? null : { confirmationStatus: 'confirmed', slot: 42, err: null }] };
    if (method === 'sendTransaction') assert.equal(params[1].encoding, 'base64');
    return { json: async () => ({ result }) };
  };
  const st = await stamp({ checkId: 'a1', sha256: SHA, settings: { on: true, secret: secret(), cluster: 'devnet', rpc: 'http://rpc' }, fetchImpl, waitMs: 10000 });
  assert.equal(st.slot, 42); assert.match(st.url, /^https:\/\/explorer\.solana\.com\/tx\/.+\?cluster=devnet$/);
  assert.deepEqual(seen.slice(0, 2), ['getLatestBlockhash', 'sendTransaction']);
});

test('a failed stamp says why; stamping is off without a key or with MONEYOWED_STAMP=off', async () => {
  const fetchImpl = async (url, init) => { const { method } = JSON.parse(init.body); return { json: async () => (method === 'sendTransaction' ? { error: { message: 'insufficient funds for fee' } } : { result: { value: { blockhash: BH, lastValidBlockHeight: 1 } } }) }; };
  await assert.rejects(stamp({ checkId: 'a1', sha256: SHA, settings: { on: true, secret: secret(), cluster: 'devnet', rpc: 'x' }, fetchImpl }), /insufficient funds/);
  assert.equal(stampSettings({}).on, false);
  assert.equal(stampSettings({ SOLANA_PRIVATE_KEY: 'k', MONEYOWED_STAMP: 'off' }).on, false);
  assert.equal(stampSettings({ SOLANA_STAMP_KEY: 'k', MONEYOWED_NETWORK: 'mainnet' }).cluster, 'mainnet-beta');
});

test('readStamp reads the memo and the block time back from chain', async () => {
  const memo = memoFor('a1', SHA);
  const fetchImpl = async () => ({ json: async () => ({ result: { slot: 7, blockTime: 1764850000, meta: { err: null, logMessages: [] }, transaction: { message: { instructions: [{ programId: MEMO_PROGRAM, program: 'spl-memo', parsed: memo }] } } } }) });
  const r = await readStamp({ signature: 'sig', rpc: 'x', fetchImpl });
  assert.equal(r.sha256, SHA); assert.equal(r.check_id, 'a1'); assert.equal(r.block_time, '2025-12-04T12:06:40.000Z'); assert.equal(r.ok, true);
});

const rpcOk = (seen) => async (url, init) => {
  const { method } = JSON.parse(init.body); seen.push(method);
  const result = method === 'getLatestBlockhash' ? { value: { blockhash: BH, lastValidBlockHeight: 100 } }
    : method === 'sendTransaction' ? 'sig' : { value: [{ confirmationStatus: 'confirmed', slot: 7, err: null }] };
  return { json: async () => ({ result }) };
};

test('on mainnet, Steady sees the signed stamp before it is sent, and its verdict is kept', async () => {
  const seen = []; let asked;
  const steady = async (x) => { asked = x; return { verdict: 'ok', reasons: [] }; };
  const st = await stamp({ checkId: 'a1', sha256: SHA, settings: { on: true, secret: secret(), cluster: 'mainnet-beta', rpc: 'http://rpc', steady }, fetchImpl: rpcOk(seen), waitMs: 5000 });
  assert.equal(asked.cluster, 'mainnet'); assert.equal(asked.wallet, st.payer);
  assert.ok(Buffer.from(asked.transaction, 'base64').includes(Buffer.from(memoFor('a1', SHA))));
  assert.deepEqual(st.steady, { verdict: 'ok', reasons: [] }); assert.ok(seen.includes('sendTransaction'));
});

test('Steady blocks the stamp: it is never sent, and why is kept', async () => {
  const seen = [];
  const steady = async () => ({ verdict: 'block', reasons: ['A token account would change owner'] });
  await assert.rejects(stamp({ checkId: 'a1', sha256: SHA, settings: { on: true, secret: secret(), cluster: 'mainnet-beta', rpc: 'http://rpc', steady }, fetchImpl: rpcOk(seen) }),
    (e) => /^Steady blocked the stamp before it was sent: A token account/.test(e.message) && e.steady.verdict === 'block');
  assert.ok(!seen.includes('sendTransaction'));
});

test('stamp settings turn Steady on with its key', () => {
  assert.equal(stampSettings({ SOLANA_STAMP_KEY: 'k' }).steady, null);
  assert.equal(typeof stampSettings({ SOLANA_STAMP_KEY: 'k', STEADY_KEY: 's' }).steady, 'function');
});

import path from 'node:path';
import { openDb } from '../src/db.js';
import { tmpDir } from './tmpdir.js';
test('a stamp keeps Steady\'s verdict in the database (and older stamps read back with none)', () => {
  const db = openDb(path.join(tmpDir('stamp-'), 'm.sqlite'));
  db.saveStamp({ check_id: 'a1', proof_sha256: SHA, signature: 's', url: 'u', cluster: 'mainnet-beta', slot: 1, steady: { verdict: 'caution', reasons: ['Memo'] } });
  db.saveStamp({ check_id: 'a2', proof_sha256: SHA, signature: 's2', url: 'u', cluster: 'devnet', slot: 2 });
  assert.deepEqual(db.getStamp('a1').steady, { verdict: 'caution', reasons: ['Memo'] });
  assert.equal(db.getStamp('a2').steady, null);
});
