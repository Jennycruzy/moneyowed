import test from 'node:test';
import assert from 'node:assert/strict';
import { readCoin, readPrice, priceFromArgus, applyCoin, fmtCoin } from '../src/argus.js';
import { draftClaim } from '../src/claim.js';

test('coins Argus prices; USD or nothing means dollars; anything else is refused', () => {
  assert.equal(readCoin('eth'), 'ETH');
  assert.equal(readCoin(' BTC '), 'BTC');
  assert.equal(readCoin('USD'), null);
  assert.equal(readCoin(''), null);
  assert.equal(readCoin(undefined), null);
  assert.equal(readCoin('DOGE'), undefined);
});

test('the price is read from the miner answer, also when the node wraps it', () => {
  assert.equal(readPrice({ price_usd: 1657.78, best_bid: 1657.7 }), 1657.78);
  assert.equal(readPrice({ result: { price_usd: '56369.4' } }), 56369.4);
  assert.equal(readPrice({ answer: 'no price' }), null);
  assert.equal(readPrice({ price_usd: 0 }), null);
});

const fakeTg = (purchase) => { const asks = []; return { asks, ask: async (body, opts) => { asks.push({ body, opts }); return purchase; } }; };

test('one paid ask to Argus miner 6262 for CRYPTO_PRICE_USD with the symbol', async () => {
  const tg = fakeTg({ status: 200, paid: true, cost_usd: 0.01, miner_id: '6262', miner_name: 'argus-strike-price', answer_sha256: 'ab12', at: '2026-12-03T12:00:00Z', answer: { price_usd: 1657.78, best_bid: 1657.7, best_ask: 1657.86, as_of: '2026-12-03T12:00:01Z' } });
  const q = await priceFromArgus(tg, 'ETH', { bucket: 'ip:x' });
  assert.deepEqual(tg.asks[0].body, { intent: 'CRYPTO_PRICE_USD', params: { symbol: 'ETH' } });
  assert.equal(tg.asks[0].opts.minerId, '6262');
  assert.equal(q.price_usd, 1657.78);
  assert.equal(q.best_ask, 1657.86);
  assert.equal(q.as_of, '2026-12-03T12:00:01Z');
  assert.equal(q.cost_usd, 0.01);
  assert.equal(q.error, undefined);
});

test('no price: a refused ask, a thrown error or no Telegraph key all say why', async () => {
  assert.match((await priceFromArgus(fakeTg({ status: 400, error: 'symbol not supported' }), 'ETH')).error, /symbol not supported/);
  assert.match((await priceFromArgus({ ask: async () => { throw new Error('LIMIT_REACHED'); } }, 'ETH')).error, /LIMIT_REACHED/);
  assert.match((await priceFromArgus(null, 'ETH')).error, /switched off/);
});

const result = () => ({
  code: 'OWED', vendor: 'bitbucket', vendor_name: 'Bitbucket', plan_label: 'Bitbucket Premium', period: '2026-11', period_start: '2026-11-01T00:00:00Z', period_end: '2026-12-01T00:00:00Z',
  regions: [], card: { sla_url: 'https://www.atlassian.com/legal/sla' }, claim: { channel: 'Ticket at support.atlassian.com' }, owed_services: ['Bitbucket'],
  deadline: '2026-12-16T00:00:00Z', deadline_rule: '15 days after the period ends', last_day: '2026-12-15',
  services: [{ service: 'Bitbucket', uptime_pct: 99.3618, threshold_pct: 99.9, covered_minutes: 275.7, allowed_minutes: 43.2, credit_pct: 10, fee: null, credit_usd: null, quotes: { threshold: 'Premium 99.9%', tiers: '10%' }, incidents: [] }],
  credit_usd_total: null,
});

test('a bill in BTC keeps full precision in the credit (no rounding to cents)', () => {
  const r = applyCoin(result(), { symbol: 'BTC', amount: 0.0123, quote: { price_usd: null, error: 'x' } });
  assert.equal(r.services[0].credit_coin, 0.00123);
  assert.equal(r.credit_coin_total, 0.00123);
  assert.equal(fmtCoin(0.00123, 'BTC'), '0.00123 BTC');
});

test('the claim asks for the coin, with the Argus dollar value beside it', () => {
  const r = result();
  r.services[0].fee = 0.8 * 1657.78; r.services[0].credit_usd = 132.62; r.credit_usd_total = 132.62;
  applyCoin(r, { symbol: 'ETH', amount: 0.8, quote: { price_usd: 1657.78, as_of: '2026-12-03T12:00:01Z', miner_id: '6262' } });
  const d = draftClaim(r);
  assert.match(d.body, /Credit tier: 10% = 0\.08 ETH on fees of 0\.8 ETH \(about \$132\.62 at \$1,657\.78 per ETH on 2026-12-03\)/);
  assert.match(d.body, /Total credit requested: 0\.08 ETH, in the currency we paid in\./);
  assert.doesNotMatch(d.body, /Total credit requested: \$/);
});

test('with no price the claim still asks for the coin amount', () => {
  const r = applyCoin(result(), { symbol: 'SOL', amount: 15, quote: { price_usd: null, error: 'timeout' } });
  const d = draftClaim(r);
  assert.match(d.body, /Credit tier: 10% = 1\.5 SOL on fees of 15 SOL\./);
  assert.match(d.body, /Total credit requested: 1\.5 SOL/);
});

test('a dollar bill is unchanged', () => {
  const r = result();
  r.services[0].fee = 2000; r.services[0].credit_usd = 200; r.credit_usd_total = 200;
  const d = draftClaim(r);
  assert.match(d.body, /Credit tier: 10% = \$200\.00 on fees of \$2000\.00\./);
  assert.match(d.body, /Total credit requested: \$200\.00\./);
});
