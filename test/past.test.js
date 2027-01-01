import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agreed, blockOn, blocksIn, momentIn } from '../src/past.js';
import { answerSupply } from '../src/supply.js';
import { answerFee } from '../src/netfee.js';
import { answerRates, inForce } from '../src/rates.js';
import { answerEconomy, yearsIn } from '../src/economy.js';

const now = new Date('2027-01-01T18:00:00Z'), hx = (n) => `0x${n.toString(16)}`, T0 = 1700000000, TOP = 200000;
// a small chain: one block every 12 seconds, the base fee in gwei is the block number over 100,000
const chain = (over = () => undefined) => async (u, o) => {
  const body = JSON.parse(o.body), one = ({ id, method, params }) => { const own = over(u, method, params); if (own !== undefined) return { id, ...own }; if (method === 'eth_getBlockByNumber') { const n = params[0] === 'latest' ? TOP : Number(params[0]); return { id, result: { number: hx(n), timestamp: hx(T0 + n * 12), hash: `h${n}`, baseFeePerGas: hx(n * 10000) } }; } if (method === 'eth_call') return { id, result: params[0].data === '0x313ce567' ? hx(18) : hx(BigInt(Number(params[1])) * 10n ** 18n) }; return { id, error: { message: 'no' } }; };
  return { ok: true, status: 200, json: async () => (Array.isArray(body) ? body.map(one) : one(body)), text: async () => '' };
};
const c = { key: 'x', rpc: ['a', 'b', 'c'] };
test('an old figure needs two nodes that agree, and two that differ give none', async () => {
  assert.equal(await agreed(c, ['eth_call', [{ data: '1' }, hx(7)]], chain()), hx(7n * 10n ** 18n)); await assert.rejects(agreed(c, ['eth_call', [{ data: '1' }, hx(7)]], chain((u) => ({ result: u })))); await assert.rejects(agreed(c, ['eth_call', [{}, hx(7)]], chain((u) => (u === 'a' ? undefined : { error: { message: 'gone' } }))), /fewer than two/);
});
test('the first block at or after a moment is found exactly', async () => { for (const n of [2, 777, 123456, TOP - 1]) { assert.equal((await blockOn(c, T0 + n * 12, chain())).n, n); assert.equal((await blockOn(c, T0 + n * 12 - 5, chain())).n, n); } await assert.rejects(blockOn(c, T0 + TOP * 12 + 99, chain())); });
test('blocks and moments are read from a question', () => { assert.deepEqual(blocksIn('at block 26673459, and how high at block 26,680,979?'), [26673459, 26680979]); assert.deepEqual(blocksIn('in the last 20 blocks'), []); const m = momentIn('the 1 March 2025 noon UTC block', now); assert.equal(m.ts, 1740830400); assert.equal(momentIn('fees now', now), null); });
test('supply and base fee at an old block', async () => {
  const s = await answerSupply({ question: 'What was the total supply of DAI on Ethereum at block 150,000?' }, { fetcher: chain(), now }); assert.equal(s.total_supply, 150000); assert.equal(s.block_number, 150000); assert.match(s.answer, /^TOTAL SUPPLY THEN: 150,000 DAI on Ethereum/);
  const g = await answerFee({ question: 'On Ethereum, what was the base fee at block 100000 and at block 150000?' }, { fetcher: chain(), now }); assert.match(g.answer, /1 gwei at block 100,000.*1\.5 gwei at block 150,000.*0\.5 gwei higher/); assert.equal(g.base_fee_gwei, 1);
  const n = await answerSupply({ question: 'Total supply of DAI on Ethereum at block 150,000?' }, { fetcher: chain((u, m) => (m === 'eth_call' ? { result: hx(u.length) } : undefined)), now }); assert.equal(n.status, 'not_held'); assert.equal(n.total_supply, null);
  const t = await answerSupply({ question: 'mint(address,uint256) is callable only by owner with no MAX_SUPPLY cap. What must an auditor flag?' }, { fetcher: chain(), now }); assert.match(t.answer, /^UNLIMITED MINTING/);
});
test('past rates are read for the day asked', async () => {
  const f = async (u) => { const day = { refRates: [{ effectiveDate: '2026-06-04', type: 'EFFR', percentRate: 3.62, targetRateFrom: 3.5, targetRateTo: 3.75 }] }, csv = '"Time Period","RIFSPFF_N.WW","RIFSPBLP_N.WW","RIFSRP_F02_N.WW"\n2021-01-27,0.08,3.25,0.25\n2021-02-03,0.08,3.25,0.25\n', mir = 'KEY,TIME_PERIOD,OBS_VALUE\nx,2021-08,7.07\n'; return { ok: true, status: 200, json: async () => day, text: async () => (/datadownload/.test(u) ? csv : /MIR\/M\.ES\.B\.A2B/.test(u) ? mir : '') }; };
  const a = await answerRates({ question: 'What was the effective federal funds rate on 2026-06-04?' }, { fetcher: f, now }); assert.equal(a.rate_pct, 3.62); assert.match(a.answer, /^EFFECTIVE FEDERAL FUNDS RATE: 3\.62% \(4 June 2026\)/);
  const b = await answerRates({ question: 'As of the week ended February 03, 2021, what weekly prime rate is recorded in H.15?' }, { fetcher: f, now }); assert.equal(b.rate_pct, 3.25); assert.equal(b.effective_date, '2021-02-03');
  const e = await answerRates({ question: 'For Spain, the average rate on new consumer loans to households that the ECB published for August 2021?' }, { fetcher: f, now }); assert.equal(e.rate_pct, 7.07); assert.match(e.answer, /SPAIN: 7\.07% \(August 2021\)/); assert.doesNotMatch(e.answer, /NOT HELD/);
  const q = (d) => inForce(`A lender quoted 6.65% until a new sheet took effect on 15 October 2026 showing 6.35%. The application is dated ${d}. What rate applies?`); assert.equal(q('14 October 2026').rate_pct, 6.65); assert.equal(q('16 October 2026').rate_pct, 6.35);
});
test('one figure over several years', async () => {
  assert.deepEqual(yearsIn('the 2021 to 2023 series, Eurostat as of 21 Dec 2026'), [2021, 2022, 2023]); const f = async () => ({ ok: true, status: 200, json: async () => [{}, [[2007, 7.26], [2010, 5.77], [2017, 4.9]].map(([d, value]) => ({ date: String(d), value }))] });
  const a = await answerEconomy({ question: 'In which of 2007, 2010 or 2017 was unemployment in Kazakhstan lowest?' }, { fetcher: f, now }); assert.equal(a.value, 4.9); assert.equal(a.period, '2017'); assert.match(a.answer, /^LOWEST IN 2017, AT 4\.90%/);
});
