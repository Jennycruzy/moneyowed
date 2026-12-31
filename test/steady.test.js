import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Telegraph } from '../src/telegraph.js';
import { steadyChecker, steadyFromEnv, steadyCluster, steadyLine, steadyShort } from '../src/steady.js';
import { compare } from '../src/evidence.js';

const KEY = '0x' + '11'.repeat(32);
const DEVNET = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
const ESCROW = { scheme: 'escrow', network: 'eip155:11155111', payTo: '0x72a70e949362670bf8bcead24efc5b8f950aa08b', extra: { message: 'Telegraph Escrow Payment\n\nWallet: {from}\nAmount: 10000 uUSDC\nNonce: {nonce}\nValid After: {validAfter}\nValid Before: {validBefore}' } };
const CHALLENGE = { error: 'payment required', accepts: [{ scheme: 'exact', network: DEVNET, payTo: 'G53EbeTZSNsAn7bj6iMFUQnq3zpDdEbHhKkPRywo8bix', price: '$0.01' }, ESCROW] };
const ANSWER = { miner_id: '6198', miner_name: 'MONEY OWED Contract SLA Check', result: { service: 'Bitbucket', uptime_pct: 99.3618, sla_target_pct: 99.9, compliant: false, period: '2026-11' } };
const res = (status, body, headers = {}) => ({ status, ok: status < 300, headers: new Headers(headers), json: async () => body, text: async () => JSON.stringify(body) });
const ledger = () => { const rows = []; return { rows, spentToday: () => 0, record: (p) => rows.push(p) }; };
const MEMO = { body: { wallet: 'w' }, digest: '0xabc', signer: '0xsteady', signature: '0xsig' };
// a payer like solanaPayer's, with Steady's answer already attached (as solanaPayer does after asking Steady)
const payer = (steady) => ({
  address: '6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x',
  pay: async () => (steady.verdict === 'block'
    ? { refused: `Steady blocked this payment before it was sent: ${steady.reasons.join('; ')}`, network: DEVNET, steady }
    : { headers: { 'X-PAYMENT': 'c29s' }, network: DEVNET, asset: 'usdc', pay_to: 'G53E', cost_usd: 0.01, steady }),
  settled: () => ({ success: true, transaction: '5SoLtx' }),
});

test('Steady /presign: sends wallet, transaction, cluster and the partner key; keeps the verdict and signed memo', async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, init }; return res(200, { result: { verdict: 'caution', reasons: ['It calls 1 program(s) Steady does not recognise: Memo…fcHr'], simulation: { ok: true } }, memo: MEMO }); };
  const check = steadyChecker({ url: 'https://steady.test/', key: 'mo_k', fetchImpl });
  const r = await check({ wallet: '6Y1d', transaction: 'AQID', cluster: 'devnet' });
  assert.equal(seen.url, 'https://steady.test/presign');
  assert.equal(seen.init.headers['x-steady-key'], 'mo_k');
  assert.deepEqual(JSON.parse(seen.init.body), { wallet: '6Y1d', transaction: 'AQID', cluster: 'devnet' });
  assert.equal(r.verdict, 'caution'); assert.equal(r.simulation_ok, true); assert.deepEqual(r.memo, MEMO);
});

test('Steady over its limit or down: no verdict, and why', async () => {
  const limited = steadyChecker({ fetchImpl: async () => res(429, { error: 'daily limit reached' }) });
  assert.deepEqual([(await limited({})).verdict, (await limited({})).error], [null, 'Steady HTTP 429: daily limit reached']);
  const down = steadyChecker({ fetchImpl: async () => { throw new Error('ECONNREFUSED'); } });
  assert.match((await down({})).error, /^Steady unreachable: ECONNREFUSED/);
  const odd = steadyChecker({ fetchImpl: async () => res(200, { result: { verdict: 'maybe' } }) });
  assert.equal((await odd({})).error, 'Steady gave no verdict');
});

test('Steady is on with a key (or STEADY_PRESIGN=on) and off otherwise; clusters map to its names', () => {
  assert.equal(steadyFromEnv({}), null);
  assert.equal(typeof steadyFromEnv({ STEADY_KEY: 'k' }), 'function');
  assert.equal(typeof steadyFromEnv({ STEADY_PRESIGN: 'on' }), 'function');
  assert.equal(steadyCluster('mainnet-beta'), 'mainnet'); assert.equal(steadyCluster('devnet'), 'devnet');
});

test('Steady says ok or caution: we pay, and the verdict is kept with the purchase', async () => {
  const steady = { verdict: 'caution', reasons: ['Memo'], memo: MEMO, checked_at: 't' };
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? res(402, CHALLENGE) : res(200, ANSWER));
  const L = ledger();
  const tg = new Telegraph({ privateKey: KEY, ledger: L, fetchImpl, solana: payer(steady) });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket', period: '2026-11' } }, { minerId: '6198' });
  assert.equal(n, 2); assert.equal(p.paid, true); assert.equal(p.payment.tx, '5SoLtx');
  assert.deepEqual(p.payment.steady, steady); assert.deepEqual(L.rows[0].payment.steady, steady);
});

test('Steady says block: nothing is sent, the ask is not paid through escrow either, and why is recorded', async () => {
  const steady = { verdict: 'block', reasons: ['A token account would change owner to someone else'], memo: MEMO };
  let n = 0;
  const fetchImpl = async () => { n++; return res(402, CHALLENGE); };
  const tg = new Telegraph({ privateKey: KEY, ledger: ledger(), fetchImpl, solana: payer(steady) });
  const p = await tg.ask({ intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket', period: '2026-11' } }, { minerId: '6198' });
  assert.equal(n, 1, 'only the first ask; no payment sent anywhere');
  assert.equal(p.paid, false); assert.equal(p.cost_usd, 0);
  assert.match(p.error, /^Steady blocked this payment before it was sent: A token account would change owner/);
  assert.equal(p.payment.steady.verdict, 'block');
});

test('the evidence row says Steady checked the payment', () => {
  const purchase = { miner_id: '6198', status: 200, paid: true, cost_usd: 0.01, answer: ANSWER.result, payment: { scheme: 'exact', network: DEVNET, tx: '5S', tx_url: 'u', steady: { verdict: 'ok', reasons: [], memo: MEMO } } };
  const row = compare(purchase, { uptime_pct: 99.3618 }, { uptime_pct: 99.3618, threshold_pct: 99.9 }, { params: { period: '2026-11' } });
  assert.deepEqual(row.paid_on.steady, { verdict: 'ok', reasons: [], error: null, digest: '0xabc' });
  assert.equal(steadyLine(row.paid_on.steady), 'checked by Steady before sending: ok');
  assert.equal(steadyShort(row.paid_on.steady), 'Steady check: ok'); assert.equal(steadyShort({ verdict: null }), 'Steady: not reached');
  assert.equal(steadyLine({ verdict: null, error: 'x' }), 'not checked by Steady (Steady could not be reached)');
});

import { buySecondOpinions, rankedPicks, learnAnswersAs } from '../src/evidence.js';
const SECOND_OPINION_MINERS = ['7410311', '20260828'];
const RESULT = { vendor: 'bitbucket', vendor_name: 'Bitbucket', period: '2026-11', period_start: '2026-11-01T00:00:00Z', period_end: '2026-12-01T00:00:00Z', regions: [], services: [{ service: 'Bitbucket', credit_pct: 10, threshold_pct: 99.9, uptime_pct: 99.3618 }] };

test('second opinions: routing first, then the direct picks at the same time, never paying the routed miner twice', async () => {
  const log = []; let open = 0, most = 0;
  const routed = SECOND_OPINION_MINERS[0];
  const tg = { ask: async (q, { minerId }) => {
    open++; most = Math.max(most, open); log.push(minerId);
    await new Promise((r) => setTimeout(r, 30)); open--;
    return { miner_id: minerId ?? routed, status: 200, paid: true, cost_usd: 0.01, answer: { uptime_pct: 99.3618, compliant: false } };
  } };
  const t = Date.now();
  const r = await buySecondOpinions(tg, RESULT, { bucket: 'b', ownMinerId: '6198', picks: SECOND_OPINION_MINERS.map((id) => ({ id })) });
  assert.equal(log[0], null, 'routing first');
  assert.ok(!log.slice(1).includes(routed), 'routed miner not bought again');
  assert.equal(r.opinions.find((o) => o.label === `direct pick ${routed}`).skipped.startsWith('Telegraph routing already bought'), true);
  assert.ok(most >= 2, 'direct picks overlap'); assert.ok(Date.now() - t < 30 * log.length, 'faster than one after another');
  assert.deepEqual(r.opinions.map((o) => o.label), ['Telegraph routing (auto)', ...SECOND_OPINION_MINERS.map((m) => `direct pick ${m}`), 'our scoped SLA miner (disclosed: run by the same team)']);
});

test('asks paid at the same time cannot pass the daily limit together', async () => {
  const fetchImpl = async (url, init) => (init.headers['X-PAYMENT'] ? (await new Promise((r) => setTimeout(r, 30)), res(200, ANSWER)) : res(402, CHALLENGE));
  const L = { rows: [], spentToday() { return this.rows.reduce((t, p) => t + p.cost_usd, 0); }, record(p) { this.rows.push(p); } };
  const tg = new Telegraph({ privateKey: KEY, ledger: L, fetchImpl, solana: payer({ verdict: 'ok', reasons: [] }), limits: { perBucketUsd: 0.02, globalUsd: 3 } });
  const q = { intent: 'SLA_COMPLIANCE_GENERAL', params: { service: 'bitbucket', period: '2026-11' } };
  const out = await Promise.allSettled([1, 2, 3].map((m) => tg.ask(q, { minerId: String(m), bucket: 'b' })));
  assert.equal(out.filter((o) => o.status === 'fulfilled' && o.value.paid).length, 2);
  assert.match(out.find((o) => o.status === 'rejected').reason.message, /daily limit for this user reached/);
  assert.equal(tg.pending.length, 0, 'nothing left counted as under way');
});

test('second opinions without a fixed list: the best-ranked miners that are not ours, the next one down when a miner cannot be reached or was already paid', async () => {
  const board = { intents: { SLA_COMPLIANCE_GENERAL: [
    { miner_slug: 'alpha', score: 0.9, rank: 1, activation_status: 'active' }, { miner_slug: 'gone', score: 0.8, rank: 2, activation_status: 'active' },
    { miner_slug: 'moneyowed-sla-terms', score: 0.7, rank: 3, activation_status: 'active' }, { miner_slug: 'paused', score: 0.6, rank: 4, activation_status: 'inactive' },
    { miner_slug: 'beta', score: 0.5, rank: 5, activation_status: 'active' }, { miner_slug: 'zero', score: 0, rank: 6, activation_status: 'active' }, { miner_slug: 'gamma', score: 0.4, rank: 7, activation_status: 'active' }] } };
  const list = await rankedPicks({ fetchImpl: async () => ({ json: async () => board }), now: 5e12 });
  assert.deepEqual(list.map((x) => x.id), ['alpha', 'gone', 'beta', 'gamma'], 'ours, the inactive one and the one scoring nothing are left out');
  const ids = { alpha: '11', beta: '22', gamma: '33' }, log = [];
  const tg = { ask: async (q, { minerId }) => { log.push(minerId);
    if (minerId === 'gone') return { miner_id: 'gone', status: 503, paid: false, cost_usd: 0, error: 'could not route this question now, try again later' };
    return { miner_id: minerId === null ? '11' : ids[minerId] ?? minerId, status: 200, paid: true, cost_usd: 0.01, answer: { uptime_pct: 99.3618, compliant: false } }; } };
  const rank = async () => list;
  const a = await buySecondOpinions(tg, RESULT, { bucket: 'b', ownMinerId: '6198', rank });
  assert.deepEqual(a.opinions.map((o) => o.label), ['Telegraph routing (auto)', 'ranked 1 on Telegraph for SLA answers', 'ranked 5 on Telegraph for SLA answers', 'our scoped SLA miner (disclosed: run by the same team)'], 'the miner that could not be reached gives way to the next');
  assert.ok(a.opinions.every((o) => !o.error && !o.skipped));
  // alpha is now known to answer as 11, the miner routing paid: it is not bought again, and the two rows are other miners
  log.length = 0;
  const b = await buySecondOpinions(tg, RESULT, { bucket: 'b', ownMinerId: '6198', rank });
  assert.ok(!log.includes('alpha'), 'the routed miner is not paid twice under its name');
  assert.deepEqual(b.opinions.map((o) => o.label), ['Telegraph routing (auto)', 'ranked 5 on Telegraph for SLA answers', 'ranked 7 on Telegraph for SLA answers', 'our scoped SLA miner (disclosed: run by the same team)']);
  // what a named miner answered as is read back from saved purchases after a restart
  learnAnswersAs([{ route: 'direct', status: 200, requested_miner: 'beta', miner_id: '11' }, { route: 'direct', status: 503, requested_miner: 'gamma', miner_id: '11' }]);
  log.length = 0;
  const d = await buySecondOpinions(tg, RESULT, { bucket: 'b', ownMinerId: '6198', rank });
  assert.ok(!log.includes('beta') && log.includes('gamma'));
  learnAnswersAs([{ route: 'direct', status: 200, requested_miner: 'beta', miner_id: '22' }]);
  // nothing ranked: routing and our own miner still answer
  const c = await buySecondOpinions(tg, RESULT, { bucket: 'b', ownMinerId: '6198', rank: async () => [] });
  assert.deepEqual(c.opinions.map((o) => o.label), ['Telegraph routing (auto)', 'our scoped SLA miner (disclosed: run by the same team)']);
});
