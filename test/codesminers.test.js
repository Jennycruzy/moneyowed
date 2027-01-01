import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerProduct, gs1Digit, isbn10, luhnOk, vinDigit } from '../src/product.js';
import { answerCredit } from '../src/credit.js';
import { answerCardRisk } from '../src/cardrisk.js';

const off = { fetcher: async () => { throw new Error('no network in this test'); } }, P = (question) => answerProduct({ question }, off), K = (question) => answerCredit({ question }), R = (question) => answerCardRisk({ question }, off);
test('product numbers: check digits, and no number is called proof of a genuine item', async () => {
  assert.equal(gs1Digit('400638133393'), 1); assert.equal(isbn10('030640615'), '2'); assert.ok(luhnOk('490154203237518')); assert.equal(vinDigit('1HGCM82633A004352'), '3');
  const a = await P('Is barcode 5449000000996 real?'); assert.equal(a.valid, true); assert.equal(a.authentic, null); assert.match(a.answer, /does not prove a genuine item/); const b = await P('GTIN 4006381333932 valid?'); assert.equal(b.authentic, false); assert.match(b.answer, /call for 1/);
  const c = await answerProduct({ question: 'VIN 1HGCM82633A004352, a 2005 Honda Accord?' }, { fetcher: async () => ({ ok: true, status: 200, json: async () => ({ Results: [{ Make: 'HONDA', Model: 'Accord', ModelYear: '2003' }] }) }) }); assert.equal(c.verdict, 'does_not_check_out'); assert.match(c.answer, /says 2005, which does not match/);
  assert.match((await P('Is serial 8F2K-99213 genuine, and does GTIN 00012345600012 resolve to it?')).answer, /serial 8F2K-99213 is another matter/); assert.equal((await P('Is this Rolex real? serial number Z123456')).verdict, 'not_verifiable_here'); assert.equal((await P('Is this handbag authentic?')).verdict, 'not_checked');
});
test('credit figures: the band of a score, a score that cannot be, and ratios', () => {
  assert.equal(K('Is a FICO score of 720 good?').band, 'good'); assert.equal(K('Score 870, is that a valid credit score?').in_range, false); assert.equal(K('Credit score 655 on VantageScore 4.0').band, 'near prime'); assert.match(K('Lender requires a minimum of 620 and the applicant has 598').answer, /^598 IS FAIR.*22 points short/); assert.equal(K('PAYDEX of 78 for a customer, should I give net 30?').value, 78);
  assert.equal(K('Monthly debts are $2,150 and gross monthly income is $6,000. What is the DTI?').value, 35.83); assert.equal(K('Mortgage $1,800, car $400, cards $150, income $96,000 a year. DTI?').value, 29.38); assert.equal(K('Balance $3,200 on a $10,000 limit, utilization?').value, 32); assert.equal(K('Is my credit ok?').status, 'figures_missing');
});
test('card payments: signs add up, good checks count, and a rate is worked out', async () => {
  assert.equal((await R('Score the chargeback risk of a $2,400 electronics purchase on a card that made 6 attempts in 10 minutes.')).risk_level, 'HIGH'); assert.equal((await R('Returning customer, $45 order, AVS and CVV match, 3DS passed')).risk_level, 'LOW'); assert.match((await R('12 declined cards in 5 minutes from one IP')).risk_level, /HIGH|CRITICAL/);
  const a = await R('No prior chargebacks, card present chip and PIN, $2,000 jewelry'); assert.equal(a.risk_level, 'LOW'); assert.ok(!a.signals.some((s) => /chargebacks/.test(s))); assert.match((await R('180 chargebacks on 9,000 transactions: is our rate too high?')).answer, /2\.00%/); assert.equal((await R('$500 payment')).status, 'details_missing'); assert.equal((await R('What is a chargeback?')).status, 'explained');
});
test('more product questions: a prefix, a digit to work out, a made-up number, a serial of digits only', async () => {
  assert.match((await P('Is a product with barcode prefix 890 made in India?')).answer, /^NOT NECESSARILY/); assert.match((await P('Compute the check digit for GTIN 629104150021')).answer, /^THE CHECK DIGIT IS 3, so the whole number is 6291041500213/); assert.match((await P('Is UPC 012345678905 valid?')).answer, /CAUTION: its digits run in order/);
  assert.equal((await P('Verify an Nvidia H100 with serial 1652823001234 from a broker.')).verdict, 'not_verifiable_here'); assert.match((await P('Seller lists AirPods for $39 with no receipt. Genuine?')).answer, /^NOT PROVEN, AND THE SIGNS ARE POOR/);
});
test('more credit questions', () => { assert.match(K('Is 620 enough for an FHA loan?').answer, /^YES, 620/); assert.match(K('Is 480 enough for an FHA loan?').answer, /^NO, 480/); assert.equal(K('I have $4,500 across cards with limits $5,000, $10,000 and $3,000, what is my utilization?').value, 25); assert.match(K('Does checking my own credit hurt my score?').answer, /^NO\./); assert.equal(K('Experian Intelliscore 76, low risk?').band, 'low risk'); });
test('a payment sent as data is read like words, cash under the line is a sign, and nothing in favour is never low', async () => {
  const a = await answerCardRisk({ question: 'Assess the risk.', transaction: '{"amount": 4200, "avs":"N","cvv":"N","ip_country":"RO","card_country":"US","new_customer":true}' }, off); assert.equal(a.risk_level, 'CRITICAL'); const g = await answerCardRisk({ question: 'Assess the risk.', transaction: { amount: 40, avs: 'Y', cvv: 'M', chargebacks: 0, ip_country: 'US', card_country: 'us' } }, off); assert.equal(g.risk_level, 'LOW');
  const c = await R('What risk score would you give a $9,500 cash deposit made three times in a week?'); assert.equal(c.risk_level, 'HIGH'); assert.doesNotMatch(c.answer, /card payment\.|3-D Secure/); assert.equal((await R('Is a $5,000 wire from a new customer risky?')).risk_level, 'MEDIUM'); assert.match((await R('Our chargeback ratio is 1.1%. Above the threshold?')).answer, /^1\.1% IS UNDER 1\.5%/);
});
