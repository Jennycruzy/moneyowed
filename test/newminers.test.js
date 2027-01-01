import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFx } from '../src/fx.js';
import { answerDelivery, serviceOf } from '../src/delivery.js';
import { answerRisk } from '../src/payrisk.js';
import { answerTx, answerTransfer, answerBalance } from '../src/chain.js';
import { answerFinancials } from '../src/financials.js';

const now = new Date('2027-01-01T12:00:00Z');
const CSV = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n' + [['USD', 1.25], ['GBP', 0.8], ['JPY', 160]].map(([c, v]) => `x,D,${c},EUR,SP00,A,2026-12-31,${v}`).join('\n');
const ecb = async () => ({ ok: true, status: 200, text: async () => CSV });

test('currency: converts through the euro, reads stated rates and European figures, and refuses what has no rate', async () => {
  const ask = (question) => answerFx({ question }, { fetcher: ecb, now });
  assert.equal((await ask('How much is 100 US dollars in EUR right now?')).converted_amount, 80); assert.equal((await ask('How much is 100 US dollars in JPY right now?')).converted_amount, 12800);
  const eu = await ask('We owe 12.500,00 EUR, how many dollars is that?'); assert.equal(eu.amount, 12500); assert.equal(eu.converted_amount, 15625);
  assert.equal((await ask('If 1 EUR = 1.10 USD, how much is $5,500 in euros?')).converted_amount, 5000); assert.match((await ask('100 naira in USD')).answer, /^NOT CONVERTED: NGN/); assert.equal((await ask('1,500 dollars to pesos')).status, 'currency_missing'); assert.equal((await ask('What will 100 USD be in EUR on 3 March 2028?')).status, 'future_date');
  const per = await ask('The bank gave me 1.20 USD per EUR on 20,000 EUR, am I being overcharged?'); assert.equal(per.converted_amount, 24000); assert.equal((await ask('The euro is at 1.05 USD. What do 2,000 EUR make?')).converted_amount, 2100); assert.match(per.answer, /4\.00% less than the ECB/);
  assert.match((await answerFx({ question: '5 USD in EUR on 2020-05-05' }, { fetcher: async () => { throw new Error('down'); }, now })).answer, /did not answer/);
});

test('delivery: counts business days, slots, grace, penalties and cut-offs, and never guesses without dates', async () => {
  const ask = (question) => answerDelivery({ question }, { now });
  const w = await ask('Order placed Tuesday 15 December 2026, delivery promised in 2 to 3 business days. What is the latest date it should arrive?'); assert.equal(w.window_end, '2026-12-18'); assert.equal(w.transit_days_max, 3);
  const late = await ask('Promised by 10 November 2026, delivered 17 November 2026. Contract: 1% of the order value per day late, capped at 5%. Order value EUR 20,000. What penalty?'); assert.equal(late.days_late, 7); assert.match(late.answer, /EUR 1,000\.00/);
  assert.equal((await ask('Ordered on 20/11/2026, came on 04/12/2026, promised 10 working days')).on_time, true); assert.equal((await ask('The slot was 9:00 to 12:00. The driver came at 12:20. In the window?')).on_time, false); assert.equal((await ask('Window between 4 and 6 pm with 15 minutes grace, he arrived 6:10 pm. ok?')).on_time, true);
  assert.equal((await ask('ordered 18 dec 2026, 4 business days, 23 december is a holiday. when latest?')).window_end, '2026-12-25'); assert.equal((await ask('was my delivery late?')).status, 'dates_missing');
  assert.equal((await ask('Promised within 48 hours, ordered 1 December 2026 10:00, arrived 3 December 2026 09:00')).on_time, true); assert.equal((await ask('ETA was Nov 3, it turned up Nov 9 2026. How late?')).days_late, 6);
  assert.match((await ask('USPS Priority Mail from New York to Los Angeles: is 2 days guaranteed?')).answer, /^NO, NOT GUARANTEED/); assert.equal(serviceOf('UPS Ground from Denver to Atlanta').route, 'Denver to Atlanta');
});

test('payment risk: new bank details are high risk until called back on a known number, and an amount alone is not judged', async () => {
  const ask = (question) => answerRisk({ question }, { now });
  assert.match((await ask('Our supplier emailed new bank details and asks us to pay $48,000 today. Is it fraud?')).risk_level, /HIGH|CRITICAL/); assert.match((await ask('A bank account change came by email; I called the number in the email and they confirmed.')).risk_level, /HIGH|CRITICAL/);
  assert.equal((await ask('Supplier changed bank account. We called them on the number on file and they confirmed. Name matches.')).risk_level, 'LOW'); assert.match((await ask('CEO texted me to buy gift cards urgently and keep it confidential')).risk_level, /HIGH|CRITICAL/); assert.equal((await ask('Payment of $5,000 to John. Fraud?')).status, 'details_missing'); assert.equal((await ask('What is business email compromise?')).status, 'explained');
  assert.match((await ask('Customer wants to pay by cheque for more than the price and have the balance wired back')).risk_level, /HIGH/); assert.match((await ask('Supplier says pay a different company name than on the contract')).risk_level, /MEDIUM|HIGH/); assert.notEqual((await ask('The invoice came from billing@paypa1.com')).risk_level, null); assert.equal((await ask('Invoice from accounts@modern.com')).risk_level, null); assert.match((await ask('Payroll got an email from an employee changing their direct deposit')).risk_level, /HIGH/); assert.equal((await ask('We pay our landlord monthly by standing order, nothing changed. Any risk?')).risk_level, 'LOW');
  const r = await ask('12 declined cards in 5 minutes from one IP'); assert.equal(r.risk_level, 'HIGH'); assert.ok(r.risk_score > 0 && r.risk_score <= 1);
});

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', A = `0x${'a'.repeat(40)}`, B = `0x${'b'.repeat(40)}`, H = `0x${'1'.repeat(64)}`, pad = (x) => `0x${x.slice(2).padStart(64, '0')}`;
const chain = (status = '0x1', token = USDC) => async (url, o) => { const one = (c) => { const r = { eth_getTransactionByHash: { from: A, to: token, value: '0x0', gasPrice: '0x1' }, eth_getTransactionReceipt: { status, blockNumber: '0x64', gasUsed: '0x5208', effectiveGasPrice: '0x1', logs: status === '0x1' ? [{ address: token, topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef', pad(A), pad(B)], data: pad(`0x${(250000000).toString(16)}`) }] : [] }, eth_blockNumber: '0x100', eth_getBlockByNumber: { timestamp: '0x69000000' }, eth_getBalance: '0x0', eth_getCode: '0x' }[c.method]; if (c.method === 'eth_call') return { jsonrpc: '2.0', id: c.id, result: c.params[0].data.startsWith('0x95d89b41') ? `0x${Buffer.from('USDC').toString('hex').padEnd(64, '0')}` : c.params[0].data.startsWith('0x313ce567') ? pad('0x6') : pad(`0x${(250000000).toString(16)}`) }; return { jsonrpc: '2.0', id: c.id, result: r }; }; const b = JSON.parse(o.body); return { ok: true, json: async () => (Array.isArray(b) ? b.map(one) : one(b)) }; };

test('chain: a claimed transfer is held against its receipt; failed, fake and unknown ones are never called paid', async () => {
  const ask = (question, f = chain()) => answerTransfer({ question }, { fetcher: f, now });
  assert.equal((await ask(`Did ${H} on Ethereum pay 250 USDC to ${B}?`)).verified, true); const short = await ask(`Did ${H} on Ethereum pay 300 USDC to ${B}?`); assert.equal(short.verified, false); assert.match(short.answer, /50 short/); assert.match((await ask(`Did ${H} on Ethereum pay 250 USDC to ${A}?`)).answer, /receiver: it went to/);
  assert.match((await ask(`Did ${H} on Ethereum pay 250 USDC to ${B}?`, chain('0x0'))).answer, /^NO, NOT PAID/); const fake = await ask(`Did ${H} on Ethereum pay 250 USDC to ${B}?`, chain('0x1', `0x${'c'.repeat(40)}`)); assert.equal(fake.verified, false); assert.match(fake.answer, /a fake at contract/);
  const none = await ask(`Did ${H} pay 250 USDC?`, async (u, o) => { const b = JSON.parse(o.body), x = (c) => ({ jsonrpc: '2.0', id: c.id, result: null }); return { ok: true, json: async () => (Array.isArray(b) ? b.map(x) : x(b)) }; }); assert.equal(none.status, 'not_found'); assert.equal(none.verified, false);
  assert.equal((await answerTx({ question: `status of ${H} on Ethereum` }, { fetcher: chain(), now })).status, 'confirmed'); assert.equal((await answerTx({ question: `status of ${H} on Ethereum` }, { fetcher: chain('0x0'), now })).status, 'reverted'); assert.equal((await answerTx({ question: 'Is 0xabc123 confirmed?' }, { now })).status, 'hash_missing');
});

test('wallet: says whether the balance covers the amount and when there is no coin for the fee; a cut address is invalid, not empty', async () => {
  const r = await answerBalance({ question: `Can ${B} on Ethereum cover a payment of 400 USDC?` }, { fetcher: chain(), now }); assert.equal(r.balance, 250); assert.equal(r.enough, false); assert.match(r.answer, /150 short/); assert.match(r.answer, /no ETH to pay a fee/); assert.equal((await answerBalance({ question: 'balance of 0x1234' }, { now })).status, 'invalid_address');
  assert.equal((await answerBalance({ question: `balance of ${B}` }, { fetcher: async () => { throw new Error('down'); }, now })).status, 'source_down');
});

test('financials: works out stated figures, and a source that is down gives no figure', async () => {
  const ask = (question, fetcher) => answerFinancials({ question }, { now, fetcher });
  assert.equal((await ask('Current assets are $450,000 and current liabilities are $300,000. What is the current ratio?')).figures.current_ratio, 1.5); assert.match((await ask('Revenue grew from $4.0 million to $5.2 million. By how much?')).answer, /\+30\.0%/); assert.equal((await ask('A supplier has revenue of £2.1m and net loss of £300k. Net margin?')).figures.net_margin, -0.14); assert.equal((await ask('What is EBITDA?')).status, 'explained'); assert.equal((await ask('good company?')).status, 'company_missing');
  const rows = [2024, 2025].map((y) => ({ start: `${y}-01-01`, end: `${y}-12-31`, val: y * 1e6, form: '10-K', filed: `${y + 1}-02-01`, accn: `0000000001-${y - 1999}-000001` })), sec = async (u) => ({ ok: true, status: 200, json: async () => (/search-index/.test(u) ? { hits: { hits: [{ _id: '0000000001', _source: { entity: 'PFIZER INC', tickers: 'PFE', rank: 1 } }] } } : /Revenue|NetIncome/.test(u) ? { units: { USD: rows } } : {}) }); const y24 = await ask('Net income of Pfizer 2024', sec); assert.equal(y24.period_end, '2024-12-31', 'the year asked for, never the latest in its place');
  const down = async () => { throw new Error('down'); }; assert.equal((await ask('What is the market cap of Bitcoin?', down)).status, 'source_down'); assert.equal((await ask('What is the market cap of Bitcoin?', down)).market_cap_usd, null);
});
