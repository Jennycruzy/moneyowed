import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpDir } from './tmpdir.js';

process.env.MONEYOWED_DATA = tmpDir('moneyowed-pay-');
const { answerPayment, luhn, abaOk, network, lookup } = await import('../src/paycheck.js'), { binRows, routeRows } = await import('../src/paybuild.js');
const dir = path.join(process.env.MONEYOWED_DATA, 'payment'); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'bins.tsv'), binRows('BIN,Brand,Type,Category,Issuer,IssuerPhone,IssuerUrl,isoCode2,isoCode3,CountryName\n457173,VISA/DANKORT,DEBIT,CLASSIC,"VESTJYSK, BANK",1,,DK,DNK,DENMARK\n411111,VISA,DEBIT,,X BANK,,,PL,POL,POLAND\n607001,RUPAY,DEBIT,,Y BANK,,,IN,IND,INDIA\n999999,RUPAY,DEBIT,,,,,IN,IND,INDIA\n'));
fs.writeFileSync(path.join(dir, 'routing.tsv'), routeRows(`021000021O0210012081082416000000000${'JPMORGAN CHASE'.padEnd(36)}X\n`, `121000248${'WELLS FARGO NA'.padEnd(18)}${'WELLS FARGO BANK, NA'.padEnd(36)}CA${'SAN FRANCISCO'.padEnd(25)}Y Y20140203\n`));
const sent = [], json = async (u) => { sent.push(u); return /openiban/.test(u) ? { bankData: { name: 'Commerzbank', bic: 'COBADEFFXXX' } } : { data: [{ attributes: { entity: { legalName: { name: 'DEUTSCHE BANK AG' } } } }] }; }, run = (question, more = {}) => answerPayment({ question, ...more }, { json, now: new Date('2026-12-29T00:00:00Z') });

test('check digits and ranges follow each number\'s own rules', () => {
  assert.ok(luhn('4111111111111111')); assert.ok(!luhn('4111111111111112')); assert.ok(abaOk('021000021')); assert.ok(!abaOk('021000022')); for (const [d, n] of [['411111', 'Visa'], ['222100', 'Mastercard'], ['272099', 'Mastercard'], ['378282', 'American Express'], ['352800', 'JCB'], ['601100', 'Discover'], ['621234', 'UnionPay'], ['220012', 'Mir']]) assert.equal(network(d)[0], n, d); assert.equal(network('272100'), null);
});
test('a sorted list is read at its start, middle and end, and a missing row is null', () => { for (const k of ['411111', '457173', '607001']) assert.equal(lookup('bins.tsv', [k])[0], k); assert.equal(lookup('bins.tsv', ['000000']), null); assert.equal(lookup('bins.tsv', ['999998']), null); assert.equal(lookup('none.tsv', ['1']), undefined); });
test('a card prefix and a routing number in one question both get a result', async () => {
  const a = await run('Is BIN 411111 a valid Visa, which issuer does it belong to, and is routing number 021000021 an active ACH route?'); assert.equal(a.valid, true); assert.equal(a.network, 'Visa'); assert.equal(a.issuing_bank, 'X BANK'); assert.match(a.answer, /^2 of 2 numbers are valid/); assert.match(a.answer, /JPMORGAN CHASE/); assert.match(a.answer, /ACTIVE OR NOT IS NOT SHOWN/);
  assert.match((await run('Is 378282 a valid Mastercard BIN?')).answer, /IS VALID AS AMERICAN EXPRESS, NOT MASTERCARD/); assert.match((await run('BIN 607001?')).answer, /IN THE OPEN CARD LIST AS RUPAY/); assert.equal((await run('Is BIN 999999 valid?')).valid, false);
});
test('the bank named in the question is held against the list', async () => {
  assert.match((await run('Is 121000248 the ABA routing number for Bank of America?')).answer, /That is not Bank of America/); assert.match((await run('Is 121000248 the ABA routing number for Wells Fargo?')).answer, /agrees with Wells Fargo/); assert.match((await run('Is routing number 021000022 valid?')).answer, /check digit is wrong/); assert.match((await run('ABA routing 02100002 ok?')).answer, /has 8 digits and must have 9/);
});
test('a full card or account number is never repeated or sent on', async () => {
  const card = await run('Is card 5555 5555 5555 4444 exp 12/25 valid?'); assert.ok(!JSON.stringify(card).replace(/\D/g, '').includes('5555555555554444')); assert.match(card.answer, /HAS EXPIRED/); sent.length = 0;
  const iban = await run('Verify IBAN DE89 3704 0044 0532 0130 00 at Commerzbank'); assert.equal(iban.valid, true); assert.equal(iban.issuing_bank, 'Commerzbank'); assert.ok(!JSON.stringify(iban).includes('0532013000')); assert.equal(sent.length, 1); assert.ok(!sent[0].includes('532013')); assert.ok(sent[0].includes('DE00370400440000000000'));
  sent.length = 0; assert.equal((await run('Is IBAN DE89370400440532013001 valid?')).valid, false); assert.equal(sent.length, 0);
});
test('SWIFT codes, tokens, rules and missing numbers', async () => {
  const b = await run('Is SWIFT code DEUTDEFF valid?'); assert.equal(b.issuing_bank, 'DEUTSCHE BANK AG'); assert.match((await run('What do the parts of SWIFT code CHASUS33XXX mean?')).answer, /CHAS is the bank, US the country \(United States\), 33 the location, and XXX the head office/); assert.match((await run('Is IBAN FI2112345600000785 valid? Say how you checked.')).answer, /divided by 97 must leave 1/); assert.match((await run('Is SWIFT code DEUTDEF0 valid?')).answer, /IS NOT USABLE.*test code/); assert.equal((await run('Is tok_1AbCdEfGh valid?')).status, 'not_public'); assert.equal((await run('Does passing Luhn mean a card is active?')).status, 'explained'); assert.equal((await run('Check my account 123456789 please')).status, 'number_missing');
});
test('a hostile question is read quickly', async () => { for (const x of ['4111 1111 ', '411111XX ', 'X', 'at A', 'A b ', 'DE89 3704 ', '021000021 ', 'BIC ABCDEF12 ', 'IBAN ', '1-', 'ABA 1']) { const t = Date.now(); await run(`BIN card SWIFT routing 411111${x.repeat(Math.ceil(5900 / x.length))}`); assert.ok(Date.now() - t < 1500, `${x} ${Date.now() - t}`); } });

test('a processor\'s stated check results give the verification status', async () => {
  const { statedChecks, answerPayment } = await import('../src/paycheck.js');
  const a = await answerPayment({ question: "A payment method verification passes Stripe Radar and 3DS2, returning `card.checks.cvc_check = 'pass'` and `address_postal_code_check = 'pass'`. Verification status?" });
  assert.equal(a.valid, true); assert.equal(a.status, 'checks_passed'); assert.match(a.answer, /^VERIFIED: every check stated passed \(security code \(CVC\): passed; billing postcode: passed; 3-D Secure: passed; the fraud screen: passed\)/);
  const b = statedChecks('Stripe returned cvc_check: fail and address_postal_code_check: pass for this card. Is the payment method verified?'); assert.equal(b.valid, false); assert.match(b.answer, /^NOT VERIFIED: security code \(CVC\): failed\. Passed: billing postcode: passed/);
  const c = statedChecks('The card came back with cvc_check unavailable, AVS match, 3D Secure authenticated. What is the verification status?'); assert.equal(c.valid, null); assert.match(c.answer, /^PARTLY VERIFIED: .*security code \(CVC\): unavailable, which is not a pass/);
  const d = statedChecks('3DS2 authentication failed but the CVC check passed. Should we accept the payment?'); assert.equal(d.valid, false); assert.match(d.answer, /^NOT VERIFIED: 3-D Secure: failed\. Passed: security code \(CVC\): passed/); assert.match(d.answer, /complete authentication again/);
  assert.equal(statedChecks('Radar risk level is elevated and the zip check failed. Is this card payment safe to ship?').valid, false);
  // questions about how a check works, or about a number, are not read as results
  assert.equal(statedChecks('How does a CVC check work?'), null); assert.equal(statedChecks('What is 3D Secure?'), null); assert.equal(statedChecks('Is BIN 411111 a valid Visa?'), null);
  assert.equal((await answerPayment({ question: 'Does passing Luhn mean a card is active?' })).status, 'explained');
});

test('a whole published test card number is named as one, and is not called a live card', async () => {
  const a = await run('Checkout form pre-screen for test string `5500000000000004`: valid Luhn check digit and active card proof?');
  assert.equal(a.valid, true); assert.equal(a.items[0].test_number, true);
  assert.match(a.answer, /IS VALID AS MASTERCARD.*the check digit \(Luhn\) is right.*THIS EXACT NUMBER IS A PUBLISHED TEST NUMBER.*NOT AN ACTIVE CARD: a test number has no account behind it/);
  const b = await run('Is 4532015112830366 a valid Visa number?'); assert.equal(b.items[0].test_number, undefined); assert.doesNotMatch(b.answer, /TEST NUMBER/);
});
