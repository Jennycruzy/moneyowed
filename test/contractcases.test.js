import test from 'node:test';
import assert from 'node:assert/strict';
import { answerCreditCase } from '../src/slacredit.js';
import { quantityCase, noTextCase } from '../src/contractcases.js';
import { answerObligations } from '../src/obligations.js';

const T95 = 'SLA 99.95%/mo; credit of MRC 50%<99,25%<99.5,10%<99.9,5%<99.95;+10% if outage>4h; excl maint notice>=72h, customer equip/config/power; claim within 30d.';
const T5 = 'Carrier shall keep 99.5%/mo uptime or credit MRC 30%<98,20%<99,10%<99.5; none for 72h-notice maint, customer equip/power, claims after 60d.';

test('credit case: long carrier outage gets tier plus the long-outage add-on', () => {
  const a = answerCreditCase(`${T95} Sep25: circuit down 380 min (carrier fibre cut, carrier repaired). Filed 10 Sep. Claims 35%.`);
  assert.equal(a.credit_pct_owed, 35);
  assert.equal(a.uptime_pct, 99.1204);
  assert.match(a.summary, /The 35% claim is correct/);
});

test('credit case: notified maintenance is excluded, the rest counts', () => {
  const a = answerCreditCase(`${T95} Oct25: down 120 min in maintenance notified 6 days ahead + 30 min unplanned. Claims 10%.`);
  assert.equal(a.downtime_minutes_counted, 30);
  assert.equal(a.downtime_minutes_excluded, 120);
  assert.equal(a.credit_pct_owed, 5);
  assert.match(a.summary, /too high; only 5% is owed/);
});

test('credit case: customer equipment and power are excluded', () => {
  for (const f of ['Jun25: down 240 min; fixed by replacing optic in customer router. Claims 25%.', 'Oct24: down 40 h; customer router unpowered throughout (site UPS empty, hurricane). Claims 50%.']) {
    const a = answerCreditCase(`${T95} ${f}`);
    assert.equal(a.credit_pct_owed, 0);
    assert.equal(a.verdict, 'No credit owed');
  }
});

test('credit case: slowness or lost sales are not paid; only uptime counts', () => {
  const a = answerCreditCase(`${T95} Jun25: circuit down 70 min. Claims 50% for lost pharmacy sales.`);
  assert.equal(a.credit_pct_owed, 10);
  assert.match(a.summary, /not what the SLA pays/);
  const b = answerCreditCase(`${T95} Aug25: no outage; port 99% full of customer OS image push. Claims 10% for slowness.`);
  assert.equal(b.credit_pct_owed, 0);
});

test('credit case: a claim after the window loses the credit', () => {
  const a = answerCreditCase(`${T5} Facts: May25: down 420 min. Filed 20 Aug 2025. Claims 10%.`);
  assert.equal(a.verdict, 'Credit lost: claim filed late');
  assert.equal(a.claim_deadline, '2025-07-30');
  const b = answerCreditCase(`${T5} Facts: Jul25: down 545 min, carrier cabinet power. Filed 15 Jul. Claims 20%.`);
  assert.equal(b.credit_pct_owed, 20);
});

test('minimum quantity: each quarter stands alone without carry-forward', () => {
  const a = quantityCase('A distribution agreement requires the distributor to buy a minimum of 1,000 units a quarter. It bought 800 in Q2 and 1,300 in Q3. The contract has no carry-forward clause. Is Q2 a breach?');
  assert.equal(a.verdict, 'Partially compliant');
  assert.match(a.summary, /Yes, Q2 is a breach\. The distributor must buy at least 1,000 units each quarter\. Q2: 800 units, 200 short/);
});

test('no contract text: says so and invents no clause', () => {
  const a = noTextCase('For a hospital equipment supply agreement, case 12 concerns a termination condition. determine the binding duty, deadline, exception, and breach outcome.');
  assert.equal(a.verdict, 'Unclear');
  assert.deepEqual(a.clauses, []);
  assert.match(a.summary, /No contract text was given/);
  assert.match(a.summary, /termination clause/);
  assert.equal(noTextCase('The Provider will make the Service available 99.9% of the time.'), null);
});

test('real clause text still goes through the sentence reader', async () => {
  const a = await answerObligations({ contract: 'Buyer shall pay each invoice within 30 days of receipt. Buyer paid the invoice 45 days after receipt.' });
  assert.equal(a.verdict, 'Non-compliant');
});

test('a day-of-month deadline: paid on the 3rd against "by the 5th" is not a breach, the 9th is', async () => {
  const a = await answerObligations({ contract: 'The tenant must pay rent by the 5th. The tenant paid on the 3rd. Is this a breach?' });
  assert.equal(a.verdict, 'Compliant');
  assert.match(a.summary, /No, not a breach/);
  const b = await answerObligations({ contract: 'The tenant must pay rent by the 5th of each month. The tenant paid on the 9th.' });
  assert.equal(b.verdict, 'Non-compliant');
});
