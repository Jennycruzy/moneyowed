import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supplySum } from '../src/supply.js';
import { loanSum, tradeTerms, answerRates } from '../src/rates.js';
import { answerFee } from '../src/netfee.js';

const none = { fetcher: async () => { throw new Error('no network in this test'); } };
test('trade credit: an early-payment discount, a factoring fee, interest for some days', () => {
  assert.equal(tradeTerms('Supplier offers 2/10 net 30. What annual rate is that?').rate_pct, 37.2449); assert.equal(tradeTerms('Factoring company charges 3% for 30 days on a $50,000 invoice. Annual rate?').interest, 1500); assert.equal(loanSum('Interest on $10,000 at 5% for 90 days').interest, 123.29); assert.equal(tradeTerms('Invoice dated 2/10/2026, net 30'), null);
});
test('supply from stated figures: raw units, a burned share, and what is left of a cap', () => {
  assert.equal(supplySum('totalSupply() returns 117484722811020 and decimals is 8. How many whole tokens?').total_supply, 1174847.2281102); assert.equal(supplySum('Project says 40% of its 500 million supply was burned. How many remain?').total_supply, 3e8); assert.match(supplySum('A token has a max supply of 21 million and 19.97 million are mined. What percent is left?').answer, /^4\.90% IS LEFT/);
});
test('fees: a raise between two prices, gas used and not the limit, a stuck payment; and rates that are not copied', async () => {
  const f = async (question) => (await answerFee({ question }, none)).answer; assert.match(await f('If I raise the gas price from 20 gwei to 30 gwei on a 21000 gas transfer how much more do I pay in ETH?'), /^YOU PAY 0\.00021 ETH MORE/); assert.match(await f('gas limit 100000, gas used 60000, price 15 gwei. Fee?'), /^THE FEE IS 0\.0009 ETH/); assert.match(await f('How do I speed up a stuck transaction?'), /^SEND IT AGAIN WITH THE SAME NONCE/);
  const r = async (question) => (await answerRates({ question }, none)).answer; assert.match(await r('What is Euribor 3 month?'), /^EURIBOR IS NOT HELD/); assert.match(await r('What rate does the US government pay on late invoices?'), /^THE PROMPT PAYMENT ACT RATE/); assert.match(await r('What is the US prime rate?'), /^NOT READ/);
});
