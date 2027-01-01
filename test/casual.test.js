import test from 'node:test';
import assert from 'node:assert/strict';
import { casual, dress, rewrite, withPercent } from '../src/casual.js';
import { lateInterest } from '../src/rates.js';
import { feeFacts } from '../src/netfee.js';
import { flightClaim } from '../src/disruption.js';
const no = { status: 'facts_missing', answer: 'NOT CHECKED' }, is = (unit, q, re, body = no) => { const r = casual(unit, q, body); assert.ok(r, `${unit}: ${q}`); assert.match(r.answer, re); return r; }, none = (unit, q, body = no) => assert.equal(casual(unit, q, body), null, `${unit}: ${q}`);
test('a name typed in small letters is found, and everyday words are not taken for one', () => {
  assert.equal(dress('has micron filed its latest 10-q?').name, 'Micron'); assert.equal(dress('is basf se legit').name, 'BASF SE'); assert.equal(dress('general electric revenue last year')?.name, 'General Electric'); assert.equal(dress('is this company safe to pay'), null);
  assert.match(rewrite('filings', { question: 'did pfizer file a 10-K?' }, { status: 'company_missing' }).question, /Pfizer/); assert.equal(rewrite('filings', { question: 'did pfizer file a 10-K?' }, { status: 'found' }), null);
  assert.equal(withPercent('99.95 sla, 2 hours down'), '99.95% sla, 2 hours down'); assert.equal(withPercent('SLA 99.9% and $95 fee'), 'SLA 99.9% and $95 fee');
});
test('uptime, health and SLA questions without a provider', () => {
  is('provider', 'I can ping the box but port 8080 times out, is the site up?', /^NO, THE SITE IS DOWN.*port 8080/); is('outages', 'API returns 200 in 900 ms, limit 500 ms. Healthy?', /^DEGRADED/); is('outages', 'API returns 200 in 300 ms, limit 500 ms. Healthy?', /^HEALTHY/); is('outages', 'returns 503 in 1 s; threshold 2 s. Healthy?', /^DOWN/);
  is('provider', '5 of 1000 failed, did we meet the 99.9% target?', /^NO, 99\.9% WAS MISSED by 0\.4/, { status: 'calculated', answer: 'UPTIME 99.5%: 995 of 1,000.' }); is('sla-terms', 'How much downtime does 99.9% allow in April 2027?', /^43\.2 MINUTES: April 2027 has 30 days/);
  const r = is('sla-terms', 'Credit 10% below 99.9%, 25% below 99%. Monthly fee $2,000.', /CREDIT OWED: 25%, which is USD 500/, { answer: 'SLA NOT MET: it delivered 98.5% uptime against a 99.9% target.' }); assert.equal(r.credit_amount, 500);
});
test('orders, suppliers and invoices', () => {
  is('links', 'The order was created and approved by the same person. Amount EUR 900, limit EUR 1,000.', /^NO, DO NOT RELEASE.*inside the limit/); none('links', 'The order was raised by Ann and approved by Bob. Amount EUR 900.'); is('vendor', 'new company formed this month, bill from a hotmail address. pay?', /^DO NOT PAY YET: 2/); none('vendor', 'Is Acme Ltd real?');
  is('invoice-match', 'One payment of EUR 900; the invoices are 400, 300 and 200. Match?', /^YES, IT MATCHES/); is('invoice-match', 'x', /^DOES NOT ADD UP: the stated total is 5\.00 too low/, { answer: "ADDS UP: the invoice's lines agree. Note: the invoice total 95.00 is 5.00 below its lines." }); none('invoice-match', 'x', { answer: 'RECONCILES: all agree.' });
});
test('risk, credit and payment questions', () => {
  is('triage', 'Flaw A CVSS 9.1 with EPSS 0.01, flaw B CVSS 7.0 with EPSS 0.8. Which first?', /^FIRST: THE ONE WITH CVSS 7 AND EPSS 0\.8/); is('security-review', 'router still on root/root', /^NOT SAFE AS IT IS: 1 finding/, { answer: 'NO FLAW NAMED' }); none('security-review', 'we changed the default password', { answer: 'ok' });
  is('credit-figures', 'utilization: $500 on a $1,000 limit and $100 on a $4,000 limit', /^CREDIT USE IS 12% OVERALL.*1 card is over/); is('credit-figures', 'mortgage 1500, car 300, salary 5400 a month, DTI?', /^DEBT-TO-INCOME IS 33\.3%/); is('card-risk', '30 disputes out of 1000 orders', /^THE CHARGEBACK RATE IS 3%/);
  is('payment-number', 'routing 021000021 account 987654321 open?', /^THE ROUTING NUMBER IS VALID/, { answer: 'x' }); is('payment-number', 'routing 021000022 account 987654321 open?', /^DO NOT USE IT/, { answer: 'x' }); is('transfer-check', 'we billed 500 EURC and got 500 USDC, settled? the order was paid', /^NOT PAID AS INVOICED/); none('transfer-check', 'invoice 500 USDC, 500 USDC arrived');
  is('financials', 'equity -$2m and debt $4m, debt to equity?', /^DEBT TO EQUITY IS -2, WHICH HAS NO USEFUL MEANING/); is('financials', 'debt 300k, equity 600k: D/E?', /^DEBT TO EQUITY IS 0\.5/);
});
test('claims held against a reading, caps, cut-offs and store credit', () => {
  const s = { answer: 'TOTAL SUPPLY: 1,000,000.00 ABC on Base. Contract: 0x1.' }; is('token-supply', 'Is the supply of ABC 1 million?', /^YES, THAT IS RIGHT/, s); is('token-supply', 'Is the supply of ABC 2 million?', /^NO, NOT 2,000,000/, s); none('token-supply', 'ABC supply?', s);
  const e = { answer: 'INFLATION IS 2.00%: the index went from 100.0 to 102.0.' }; is('economy', 'Index from 100.0 to 102.0, rent $1,000 is indexed, max 3%. New rent?', /^THE NEW PRICE IS USD 1,020.*under the cap/, e); is('delivery', 'Next-day delivery, cut-off 2pm. Ordered Tuesday 1:30pm, when?', /^WEDNESDAY/); is('delivery', 'Next-day delivery, cut-off 2pm. Ordered Friday 3pm, when?', /^TUESDAY/);
  is('return-window', 'Returns within 90 days, store credit after 30 days. Bought 20 days ago.', /^A REFUND/); is('return-window', 'Returns within 90 days, store credit after 30 days. Bought 100 days ago.', /^NOTHING IS DUE/);
});
test('late interest by country, gas that was used, and flights in small letters', async () => {
  assert.equal(feeFacts('gas limit was 90000 but only 40,000 was used at 10 gwei').units, 40000); assert.match(flightClaim('flight madrid to berlin cancelled 3 days before departure, compensation?').answer, /^YES, EUR 400/); assert.match(flightClaim('Delta flight from Boston to Rome 5 hours late, EU compensation?').answer, /^NO, EU compensation does not apply/); assert.equal(flightClaim('is london busy today'), null);
  assert.equal(await lateInterest('The goods were delivered 10 days late'), null);
});
test('a count frozen at a height, core inflation, and a risky order in a shop with many chargebacks', async () => {
  const { answerEconomy } = await import('../src/economy.js'), { answerCardRisk } = await import('../src/cardrisk.js');
  assert.match((await answerEconomy({ question: 'What does core inflation exclude?' })).answer, /^CORE INFLATION LEAVES OUT FOOD AND ENERGY/);
  const a = await answerCardRisk({ question: 'Assess a $1,900 laptop order, overnight delivery, name mismatch; our chargeback ratio is 1.2%.' }); assert.match(a.answer, /^(?:MEDIUM|HIGH|CRITICAL) RISK/); assert.match(a.answer, /already 1\.2%/); assert.match((await answerCardRisk({ question: 'Our chargeback ratio is 0.4%. Fine?' })).answer, /^0\.4% IS UNDER/);
});
