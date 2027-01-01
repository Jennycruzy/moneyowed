import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tmpDir } from './tmpdir.js';

process.env.MONEYOWED_DATA = tmpDir('moneyowed-post-');
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
delete process.env.TELEGRAPH_PRIVATE_KEY;
const { default: server } = await import('../src/server.js');
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const base = `http://127.0.0.1:${process.env.PORT}`;
after(() => server.close());

const contract = 'The Provider will make the Service available 99.9% of the time each calendar month. If Monthly Uptime falls below 99.9%, Customer may claim a credit of 10% of monthly fees by emailing support within 30 days.';

async function post(p, body, type) {
  const r = await fetch(base + p, { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal(r.status, 200);
  return r.json();
}

test('contract POST reads the contract from JSON, a form and plain text', async () => {
  const get = await (await fetch(`${base}/miner/contract?contract=${encodeURIComponent(contract)}`)).json();
  assert.ok(get.obligations.length >= 2);
  for (const [body, type] of [
    [JSON.stringify({ contract }), 'application/json'],
    [new URLSearchParams({ contract }).toString(), 'application/x-www-form-urlencoded'],
    [contract, 'text/plain'],
  ]) {
    const a = await post('/miner/contract', body, type);
    assert.equal(a.verdict, get.verdict, type);
    assert.deepEqual(a.obligations, get.obligations, type);
  }
});

test('SLA POST reads its question from a JSON body', async () => {
  const question = 'Did GitHub meet its SLA for Actions in 2026-09?';
  const get = await (await fetch(`${base}/miner/sla?question=${encodeURIComponent(question)}`)).text();
  const a = await post('/miner/sla', JSON.stringify({ question }), 'application/json');
  const strip = (o) => JSON.stringify(o, (k, v) => (/(_at|_ms|latency|elapsed)$/.test(k) ? undefined : v));
  assert.equal(strip(a), strip(JSON.parse(get)));
});

test('each single-question miner answers through the web server, by GET and POST', async () => {
  for (const [p, question, want] of [
    ['currency', 'What is the mid-market rate?', /^THE MID-MARKET RATE/], ['transaction', 'Is 0xabc123 confirmed?', /^NOT LOOKED UP/], ['transfer-check', 'Invoice was 2,500 USDC but only 2,495 USDC arrived. Paid in full?', /^SHORT-PAID/], ['wallet-balance', 'balance of 0x1234', /^NOT A VALID ADDRESS/],
    ['delivery', 'The slot was 9:00 to 12:00. The driver came at 12:20. In the window?', /^OUTSIDE THE WINDOW, LATE/], ['financials', 'Receivables $120,000, annual sales $1,000,000, what is the DSO?', /^DSO 43\.8 days/], ['payment-risk', 'CEO texted me to buy gift cards urgently and keep it confidential', /^(?:HIGH|CRITICAL) RISK/],
    ['network-fee', '65,000 gas at 12 gwei, ETH at $3,000: what is the fee?', /^THE FEE IS 0\.00078 ETH, USD 2\.34/], ['token-supply', '1,000,000 tokens minted, 250,000 burned. How many exist?', /^750,000 TOKENS EXIST/], ['lending-rate', 'Monthly payment on a $300,000 loan at 6.5% for 30 years?', /^USD 1,896\.20 A MONTH/], ['economy', 'The CPI went from 310.3 to 319.1 in a year. Inflation rate?', /^INFLATION IS 2\.84%/],
    ['travel-claim', 'BA117 from LHR to JFK arrived 5 hours late, what compensation?', /^YES, GBP 520/], ['return-window', 'Returns within 14 days of delivery. Delivered 3 March 2026, can I return it on 18 March 2026?', /^NO, THE RETURN WINDOW CLOSED/], ['ticket-refund', 'Fare EUR 80, refundable with a cancellation penalty of EUR 12. Refund?', /^YES, REFUNDABLE: EUR 68/],
    ['product-code', 'Is GTIN 4006381333932 valid?', /^NOT A VALID PRODUCT NUMBER/], ['credit-figures', 'Is a FICO score of 720 good?', /^720 IS GOOD/], ['card-risk', '180 chargebacks on 9,000 transactions: is the rate too high?', /^THE CHARGEBACK RATE IS 2\.00%/],
    ['cve', 'How severe is it?', /./], ['email-security', 'What does DMARC p=reject mean?', /./], ['registry', 'Is it registered?', /./],
    ['dns', 'Can I put a CNAME at the apex?', /^NOT ALLOWED/], ['certificate', 'Does *.example.com cover a.b.example.com?', /^NO: /], ['ip-reputation', 'Is it malicious?', /^NOT CHECKED/], ['link-check', 'Is this link safe?', /^NOT CHECKED/], ['invoice-match', 'Invoice: 10 units at $5. PO: 10 units at $4. Match?', /^DOES NOT RECONCILE/], ['payment-number', 'Is routing number 021000022 valid?', /^Routing number 021000022 IS NOT VALID/], ['security-review', 'Review: password = "hunter2xx"', /^NOT SAFE AS IT IS/],
  ]) {
    const r = await fetch(`${base}/miner/${p}?question=${encodeURIComponent(question)}`); assert.equal(r.status, 200, p); assert.match((await r.json()).answer, want, p);
    assert.match((await post(`/miner/${p}`, JSON.stringify({ question }), 'application/json')).answer, want, p);
  }
  for (const y of ['cve', 'email', 'registry', 'dns', 'certificate', 'security', 'ip', 'currency', 'transaction', 'transfer', 'balance', 'delivery', 'financials', 'risk', 'fee', 'supply', 'rates', 'economy', 'product', 'credit', 'card', 'travel', 'returns', 'fare']) assert.match(await (await fetch(`${base}/miner-${y}.yaml`)).text(), /^version: "1"\nkind: miner/, y);
});
