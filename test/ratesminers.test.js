import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerFee, feeFacts } from '../src/netfee.js';
import { answerSupply, supplySum } from '../src/supply.js';
import { answerRates, loanSum, lateInterest, readH15 } from '../src/rates.js';
import { answerEconomy, landsIn, told } from '../src/economy.js';

const now = new Date('2027-01-01T18:00:00Z'), J = (x) => ({ ok: true, status: 200, json: async () => x, text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) }), w = (n) => `0x${BigInt(n).toString(16).padStart(64, '0')}`;
const coins = { data: [{ symbol: 'ETH', name: 'Ethereum', price_usd: '2000', csupply: '120000000', tsupply: '120000000', msupply: '' }, { symbol: 'BTC', name: 'Bitcoin', price_usd: '50000', csupply: '19970852', tsupply: '19970852', msupply: '21000000' }] };
const H15 = '<table><tr><th>Instruments</th><th>2026 Dec 29</th><th>2026 Dec 30</th></tr><tr><th>Bank prime loan <sup>2</sup> 3 7</th><td>&nbsp;7.25&nbsp;</td><td>7.25</td></tr><tr><th>Treasury constant maturities</th><td></td><td></td></tr><tr><th>Nominal 9</th><td></td><td></td></tr><tr><th>10-year</th><td>5.07</td><td>n.a.</td></tr></table>';
const net = async (u, o) => {
  u = String(u); if (/coinlore/.test(u)) return J(coins); if (/mempool/.test(u)) return J({ fastestFee: 3, halfHourFee: 1, hourFee: 1 });
  if (/newyorkfed/.test(u)) return J({ refRates: [{ type: 'SOFR', percentRate: 4.2, effectiveDate: '2026-12-30' }, { type: 'SOFRAI', average30day: 4.11, average90day: 4, average180day: 3.9, effectiveDate: '2026-12-31' }, { type: 'EFFR', percentRate: 4.14, targetRateFrom: 4, targetRateTo: 4.25, effectiveDate: '2026-12-30' }] });
  if (/h15/.test(u)) return J(H15); if (/bankofengland/.test(u)) return J('DATE,IUDBEDR\n29 Jun 2026,3.75\n30 Jun 2026,3.75\n'); if (/ecb\.europa/.test(u)) return J('KEY,TIME_PERIOD,OBS_VALUE\nX,2026-07-01,2.4\n');
  if (/worldbank/.test(u)) return J([{}, [{ date: '2025', value: 4 }, { date: '2024', value: 3.5 }]]); if (/bls/.test(u)) return J({ status: 'REQUEST_SUCCEEDED', Results: { series: [{ seriesID: 'CUUR0000SA0', data: [{ year: '2026', period: 'M11', value: '336' }, { year: '2025', period: 'M11', value: '320' }] }, { seriesID: 'LNS14000000', data: [{ year: '2026', period: 'M11', value: '4.0' }] }] } });
  const B = [].concat(JSON.parse(o.body)), L = B.map((c) => { const d = c.params?.[0]?.data || ''; return { id: c.id, result: c.method === 'eth_gasPrice' ? '0x3b9aca00' : c.method === 'eth_feeHistory' ? { baseFeePerGas: ['0x3b9aca00', '0x35a4e900'] } : c.method === 'eth_getBlockByNumber' ? { number: '0x64', timestamp: '0x6b2f5a00' } : /^0x18160ddd/.test(d) ? w(1000n * 10n ** 8n) : /^0x313ce567/.test(d) ? w(8) : /^0x70a08231/.test(d) ? w(/dead$/i.test(d) ? 250n * 10n ** 8n : 0) : w(0) }; }); return J(Array.isArray(JSON.parse(o.body)) ? L : L[0]);
};
const ask = (f, question, more = {}) => f({ question, ...more }, { fetcher: net, now });

test('network fee: read, worked out, explained, and not guessed', async () => {
  const a = await ask(answerFee, 'What is the current gas price in Gwei on the Ethereum network?'); assert.equal(a.gas_price_gwei, 1); assert.equal(a.chain, 'ethereum'); assert.ok(Math.abs(a.transfer_fee_usd - 0.042) < 1e-9); assert.match(a.answer, /^ETHEREUM GAS PRICE NOW: 1 gwei/);
  assert.match((await ask(answerFee, 'Ethereum fees felt high yesterday, what are they now?')).answer, /not kept here/); assert.match((await ask(answerFee, 'Bitcoin fee now?')).answer, /^BITCOIN FEES NOW: 3 sat\/vB/); assert.equal((await ask(answerFee, 'gas price on tron?')).status, 'not_covered');
  assert.equal((await ask(answerFee, 'Does a failed transaction still cost gas?')).status, 'explained'); assert.match((await ask(answerFee, 'base fee 20 gwei, tip 2 gwei, 21,000 gas: what do I pay?')).answer, /0\.000462 ETH/); assert.deepEqual(feeFacts('65,000 gas at 12 gwei, ETH at $3,000'), { units: 65000, gwei: [12], price: 3000 });
  assert.equal((await answerFee({ question: 'gas on Base?' }, { fetcher: async () => { throw new Error('down'); }, now })).status, 'source_down');
});
test('token supply: the contract, the burned part, a stated figure, and no guess for an unknown symbol', async () => {
  const a = await ask(answerSupply, 'What is the total supply of WBTC on Ethereum?'); assert.equal(a.total_supply, 1000); assert.equal(a.burned, 250); assert.equal(a.chain, 'ethereum'); assert.match(a.answer, /leaving 750/);
  assert.match((await ask(answerSupply, 'Is it true that WBTC has a supply of 5,000?')).answer, /^NO, THE FIGURE IS OFF BY/); const b = await ask(answerSupply, 'Total supply of USDT on Ethereum and Polygon?'); assert.match(b.answer, /bridged copy/); assert.equal(b.total_supply, 1000);
  assert.equal((await ask(answerSupply, 'Total supply of Bitcoin?')).max_supply, 21000000); assert.equal((await ask(answerSupply, 'total supply of ZZQX token')).status, 'token_missing'); assert.equal(supplySum('1,000 tokens minted, 400 burned and 100 locked').circulating_supply, 500); assert.equal(supplySum('What is the supply?'), null);
});
test('lending rates: published ones, margins, loans, and a rate that is not held', async () => {
  assert.equal((await ask(answerRates, 'What is the US prime rate?')).rate_pct, 7.25); assert.equal((await ask(answerRates, 'Our loan is prime + 2%. Rate now?')).rate_pct, 9.25); const s = await ask(answerRates, 'SOFR overnight, 30-day average and 90-day average'); assert.deepEqual(s.rates.map((x) => x.rate_pct), [4.2, 4.11, 4]);
  assert.match((await ask(answerRates, 'What is the federal funds target range?')).answer, /4\.00% to 4\.25%/); assert.equal((await ask(answerRates, 'average 30-year mortgage rate in the US')).rate_pct, null); assert.match((await ask(answerRates, 'What was the prime rate in 2019?')).answer, /^THE PAST FIGURE ASKED FOR IS NOT HELD/);
  assert.equal(loanSum('monthly payment on a $300,000 loan at 6.5% for 30 years').payment, 1896.2); assert.equal(loanSum('24% a year compounded monthly, effective rate?').rate_pct, 26.8242); assert.equal(readH15(H15)['cmt:10-year'].rate, 5.07);
});
test('interest on a late invoice by the law of the UK and the EU, or by the contract', async () => {
  const o = { fetcher: net, now }, a = await lateInterest('A UK customer is 45 days late on a £12,000 invoice. How much statutory interest can I charge?', o); assert.equal(a.rate_pct, 11.75); assert.equal(a.interest, 173.84); assert.equal(a.compensation, 100);
  const b = await lateInterest('EU customer owes EUR 5,000, 30 days overdue. Interest?', o); assert.equal(b.rate_pct, 10.4); assert.equal(b.interest, 42.74); assert.equal((await lateInterest('Invoice of $8,000 due 1 November 2026, contract says 1.5% per month on overdue. Interest to 31 December 2026?', o)).interest, 240); assert.equal(await lateInterest('What is the prime rate?', o), null);
});
test('economic figures: month and year, a figure not out yet, a missing country, and sums', async () => {
  const a = await ask(answerEconomy, 'Latest US CPI year over year, and the federal funds target range?'); assert.equal(a.rate_pct, 5); assert.match(a.answer, /November 2026: 5%.*4\.00% to 4\.25%/); assert.match((await ask(answerEconomy, 'US inflation in December 2026?')).answer, /not published yet/); assert.equal((await ask(answerEconomy, 'inflation rate?')).status, 'country_missing');
  assert.equal((await ask(answerEconomy, 'Unemployment rate in Brazil in 2024?')).rate_pct, 3.5); assert.equal((await ask(answerEconomy, 'Unemployment rate in the United States?')).rate_pct, 4); assert.ok(Math.abs(told('Nominal rate is 5% and inflation is 3%. Real interest rate?').rate_pct - 1.9417) < 0.001); assert.ok(Math.abs(told('Inflation is 3% and the nominal rate is 5%. Real interest rate?').rate_pct - 1.9417) < 0.001);
  assert.deepEqual(landsIn('Compare Niger and Nigeria'), ['NE', 'NG']); assert.deepEqual(landsIn('tell us the inflation'), []); assert.deepEqual(landsIn('unemployment in Germany'), ['DE']);
});
