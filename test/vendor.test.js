import test from 'node:test';
import assert from 'node:assert/strict';
import { payRisk, answerVendor, readVendor, parseLists, abnOk, acnOk, gbVatOk, ibanOk, leiOk, legal } from '../src/vendor.js';

const LISTS = { ...parseLists({ sdn: '36,"AEROCARIBBEAN AIRLINES",-0- ,"CUBA",-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- \n77,"ORION SHIPPING LLC",-0- ,"SDGT] [IFSR",-0- ,-0- ', alt: '77,5,"aka","ORION LINES",-0- ', un: '<L><ENTITY><FIRST_NAME>NORTH TRADE BANK</FIRST_NAME><REFERENCE_NUMBER>KPe.1</REFERENCE_NUMBER><UN_LIST_TYPE>DPRK</UN_LIST_TYPE><ENTITY_ALIAS><ALIAS_NAME>NTB</ALIAS_NAME></ENTITY_ALIAS></ENTITY></L>' }), read: '2026-12-29' };
const lei = (id, name, country, no, status = 'ACTIVE') => ({ attributes: { lei: id, entity: { legalName: { name }, status, registeredAs: no, legalAddress: { addressLines: ['1 High St'], city: 'Town', postalCode: '1', country } }, registration: { status: 'ISSUED' } } });
const LEI = { 'google ireland limited': [lei('G1', 'GOOGLE IRELAND LIMITED', 'IE', '368047')], 'acme ltd': [lei('A1', 'ACME Co., Ltd.', 'VG', '1640939')], tesla: [lei('T1', 'TESLA', 'FR', '33532')], delta: [lei('D1', 'DELTA', 'FR', '1'), lei('D2', 'DELTA', 'BE', '2')], 'telstra limited': [lei('X1', 'TELSTRA LIMITED', 'AU', '086 174 781')], 'old firm gmbh': [lei('O1', 'Old Firm GmbH', 'DE', '9', 'INACTIVE')], W38RGI023J3WT1HWRP32: [lei('W38RGI023J3WT1HWRP32', 'Siemens Aktiengesellschaft', 'DE', 'HRB 6684')] };
const VAT = { 'IE/vat/6388047V': { isValid: true, userError: 'VALID', name: 'GOOGLE IRELAND LIMITED', address: 'DUBLIN 4' }, 'DE/vat/123456789': { isValid: false, userError: 'INVALID' }, 'DE/vat/143454214': { isValid: true, userError: 'VALID', name: '---', address: '---' }, 'FR/vat/12345678901': { isValid: false, userError: 'MS_UNAVAILABLE' } };
const fetcher = async (u) => {
  const ok = (v) => ({ ok: true, status: 200, json: async () => v }), x = new URL(u);
  if (/gleif/.test(u)) { const n = x.searchParams.get('filter[entity.legalName]') || x.pathname.split('/').pop(); return ok({ data: LEI[n] || LEI[n.toLowerCase()] || [] }); }
  if (/vies/.test(u)) return ok(VAT[u.split('/ms/')[1]]);
  if (x.searchParams.has('keysTyped')) return ok({ hits: { hits: /^(?:tesla|apple inc)/i.test(x.searchParams.get('keysTyped')) ? [/tesla/i.test(u) ? { _id: '1318605', _source: { entity: 'Tesla, Inc. (TSLA)', tickers: 'TSLA', rank: 9 } } : { _id: '320193', _source: { entity: 'Apple Inc. (AAPL)', tickers: 'AAPL', rank: 9 } }] : [] } });
  if (/CIK0001318605/.test(u)) return ok({ name: 'Tesla, Inc.', tickers: ['TSLA'], cik: '1318605', ein: '912197729', stateOfIncorporation: 'TX', addresses: {} }); if (/CIK0000320193/.test(u)) return ok({ name: 'Apple Inc.', tickers: ['AAPL'], cik: '320193', ein: '942404110', stateOfIncorporation: 'CA', addresses: {} });
  return { ok: false, status: 404 };
};
const ask = (question, more = {}) => answerVendor({ question }, { fetcher, sanctions: LISTS, ...more }), of = (a, c) => a.checks.find((x) => x.check === c)?.result;

test('check digits against published numbers', () => {
  assert.ok(abnOk('51 824 753 556') && abnOk('49 004 028 077') && !abnOk('51 824 753 557')); assert.ok(acnOk('004 085 616') && !acnOk('004 085 617')); assert.ok(gbVatOk('980780684') && !gbVatOk('980780685'));
  assert.ok(ibanOk('DE89 3704 0044 0532 0130 00') && ibanOk('GB29 NWBK 6016 1331 9268 19') && !ibanOk('DE89 3704 0044 0532 0130 01')); assert.ok(leiOk('W38RGI023J3WT1HWRP32') && !leiOk('W38RGI023J3WT1HWRP33'));
});
test('valid VAT number held by the vendor: cleared, with name and address', async () => { const a = await ask('Verify supplier Google Ireland Limited, VAT IE6388047V, before we pay them.'); assert.equal(a.status, 'cleared'); assert.equal(a.valid, true); assert.equal(a.registered_name, 'GOOGLE IRELAND LIMITED'); });
test('a valid VAT number that belongs to someone else fails', async () => { const a = await ask('Check vendor Contoso Ireland Ltd with VAT number IE6388047V.'); assert.equal(a.valid, false); assert.match(a.answer, /belongs to GOOGLE IRELAND LIMITED, not Contoso/); });
test('an invalid number fails; a register that is down leaves it open, never failed', async () => {
  assert.equal((await ask('Is VAT number DE123456789 valid for Muster GmbH?')).valid, false); const d = await ask('Verify vendor Dupont SARL, VAT FR12345678901'); assert.equal(of(d, 'tax number'), 'not_checked'); assert.equal(d.valid, null);
});
test('a country that hides the holder: valid, and the name is said to be unconfirmed', async () => assert.match((await ask('Vendor SAP SE, VAT DE143454214')).answer, /does not publish the holder's name/));
test('a name alone is not an identity', async () => {
  const a = await ask('Verify vendor Acme Ltd before onboarding: tax ID, bank account ownership, ISO certification and sanctions clearance.'); assert.equal(a.valid, null); assert.equal(a.status, 'not_settled'); assert.equal(of(a, 'registration'), 'not_checked'); assert.equal(of(a, 'certificates'), 'not_checked'); assert.equal(of(a, 'bank account'), 'not_checked');
  assert.match((await ask('Is Delta a safe supplier?')).answer, /2 companies .* named DELTA/); const t = await ask('Is vendor Tesla legitimate?'); assert.match(t.answer, /SEC-registered company \(TSLA/); assert.doesNotMatch(t.answer, /FR/);
});
test('EIN against the company\'s own SEC record', async () => { assert.equal((await ask('Validate Apple Inc. (EIN 94-2404110) for onboarding')).valid, true); assert.equal((await ask('Validate Apple Inc. (EIN 12-3456789) for onboarding')).valid, false); });
test('ABN through the company number, the contract register, and its check digits', async () => {
  assert.equal(of(await ask('Vendor: Telstra Limited, ABN 64 086 174 781.'), 'tax number'), 'passed'); assert.equal(of(await ask('Vendor: Some Firm Pty Ltd, ABN 64 086 174 782.'), 'tax number'), 'failed');
  const s = await ask('Vendor: Other Firm Pty Ltd, ABN 51 824 753 556.', { supplier: () => ({ name: 'Real Holder Pty Ltd' }) }); assert.equal(s.valid, false);
});
test('bank: another holder fails, a good IBAN still needs the bank', async () => {
  assert.equal(of(await ask('Onboard supplier Nordwind Handels GmbH, IBAN DE89 3704 0044 0532 0130 00, account holder Jan Schmidt.'), 'bank account'), 'failed'); assert.equal(of(await ask('Onboard supplier Nordwind Handels GmbH, IBAN DE89 3704 0044 0532 0130 00'), 'bank account'), 'not_checked'); assert.equal(of(await ask('Onboard supplier Nordwind Handels GmbH, IBAN DE89 3704 0044 0532 0130 01'), 'bank account'), 'failed');
});
test('sanctions: names and aliases, for review and never as proof; no list, no clearance', async () => {
  const a = await ask('Can we pay AEROCARIBBEAN AIRLINES? Run vendor checks.'); assert.equal(a.status, 'do_not_onboard_yet'); assert.match(a.answer, /not proof/); assert.equal(of(await ask('Verify vendor Orion Lines'), 'sanctions'), 'failed'); assert.equal(of(await ask('Verify vendor North Trade Bank'), 'sanctions'), 'failed');
  assert.equal(of(await ask('Verify vendor Google Ireland Limited', { sanctions: { by: new Map(), us: 0, un: 0 } }), 'sanctions'), 'not_checked');
});
test('LEI of another company, and a company no longer active', async () => { assert.match((await ask('Supplier LEI W38RGI023J3WT1HWRP32 says it is Bosch GmbH. Verify.')).answer, /belongs to Siemens/); assert.equal(of(await ask('Verify vendor Old Firm GmbH'), 'registration'), 'failed'); });
test('reading names', () => { assert.equal(readVendor({ question: 'Vet Microsoft Corporation (EIN 91-1144442): tax ID' }).vendor, 'Microsoft Corporation'); assert.equal(readVendor({ question: 'Is VAT number DE123456789 valid for Muster GmbH?' }).vendor, 'Muster GmbH'); assert.equal(legal('Acme Limited'), legal('ACME Ltd.')); assert.notEqual(legal('Acme Ltd'), legal('ACME Co., Ltd.')); });
test('nothing to check is said', async () => assert.equal((await ask('Verify vendor')).status, 'details_missing'));
test('register entries pasted into the question: different LEIs are different companies', async () => {
  const a = await ask('Vendor query "Nordic", hits found: RS Nordic AB (SE, 6367002O..., ACTIVE/LAPSED); Chipperfield Holdings AB (SE, 54930065..., ACTIVE/ISSUED). Single counterparty or distinct legal entities?');
  assert.equal(a.status, 'distinct_entities'); assert.match(a.answer, /2 different LEIs/); assert.match(a.answer, /lapsed for RS Nordic AB/);
  const b = await ask('Are these one company or two? Acme Ltd (GB, 54930065AB..., ACTIVE/ISSUED); Acme Limited (GB, 54930065AB..., ACTIVE/ISSUED).'); assert.equal(b.status, 'one_entity');
});
test('a LEI question gets the LEI, jurisdiction and city back', async () => { const a = await ask('Is Siemens Aktiengesellschaft, LEI W38RGI023J3WT1HWRP32, a registered entity? Return jurisdiction and city.'); assert.match(a.answer, /LEI W38RGI023J3WT1HWRP32.*jurisdiction DE, city Town/); });

test('a company with no LEI is looked up in its own country\'s register', async () => {
  const uk = async ({ question }) => (/United Kingdom/.test(question) ? { status: 'found', legal_name: 'AURORA WHOLESALE LTD', registration_id: '16906381', active: true, incorporated: '2025-12-12', registered_address: 'MANCHESTER' } : /812604999/.test(question) ? { status: 'found', legal_name: 'YES GRAPHISME', registration_id: '812604999', active: true, incorporated: '2015-06-24' } : { status: 'not_found' }), now = new Date('2026-12-29T00:00:00Z');
  const a = await answerVendor({ question: 'Assess Aurora Wholesale Limited before payment', vendor: 'Aurora Wholesale Limited', vat_number: 'GB195225354' }, { fetcher, sanctions: LISTS, register: uk, now }); assert.equal(of(a, 'registration'), 'passed'); assert.match(a.answer, /active company in the official register of the United Kingdom \(company number 16906381/); assert.match(a.answer, /young, about 13 months/); assert.equal(a.valid, true);
  const off = async (u) => (/vies/.test(u) ? { ok: true, status: 200, json: async () => ({ isValid: false, userError: 'INVALID' }) } : fetcher(u)), b = await answerVendor({ question: 'Validate the VAT number', vendor: 'YES GRAPHISME', vat_number: 'FR55812604999' }, { fetcher: off, sanctions: LISTS, register: uk, now }); assert.equal(of(b, 'registration'), 'passed'); assert.equal(of(b, 'tax number'), 'failed'); assert.equal(b.valid, false); assert.match(b.answer, /right company number \(812604999\) for YES GRAPHISME, so the company is real/);
  const c = await answerVendor({ question: 'Validate the VAT number', vendor: 'Other Firm SARL', vat_number: 'FR55812604999' }, { fetcher: off, sanctions: LISTS, register: uk, now }); assert.match(c.answer, /belongs to YES GRAPHISME.*not Other Firm SARL/);
  const d = await answerVendor({ question: 'Assess Aurora Wholesale Limited', vendor: 'Aurora Wholesale Limited', vat_number: 'GB195225354' }, { fetcher, sanctions: LISTS, register: async () => { throw new Error('off'); }, now }); assert.equal(of(d, 'registration'), 'not_checked');
});

test('a VAT number near the word bank is still a VAT number', () => { const v = readVendor({ question: 'Are the tax and bank identifiers valid?', vendor: 'Aurora Wholesale Limited', vat_number: 'GB195225354' }); assert.equal(v.iban, null); assert.equal(v.vat.land, 'GB'); });

test('a payee that is not the company on the contract is a high risk', () => { assert.match(payRisk('A vendor requests wire payment to a bank account in the Cayman Islands held under a different beneficiary name than the US Delaware LLC that signed.').answer, /^HIGH RISK: do not pay/); assert.equal(payRisk('Is Acme Ltd a different company from Acme Inc?'), null); assert.equal(payRisk('Check the bank account of Acme Ltd'), null); });

test('a payee that is not the vendor fails the bank check, even when the names are alike', async () => {
  const a = await ask('We received new bank details for our supplier Siemens AG: IBAN DE89370400440532013000, account holder Siemens Trading LLC. Is it safe to pay to this account?');
  assert.equal(of(a, 'bank account'), 'failed'); assert.match(a.answer, /^NOT VERIFIED, DO NOT PAY THIS ACCOUNT: hold Siemens AG/); assert.match(a.answer, /a similar name is still a different legal entity/);
  const b = await ask('Vendor packet: legal name Northwind GmbH; VAT DE811907980 confirmed valid in VIES; bank confirmation letter shows account holder NW Trading Ltd, IBAN GB29NWBK60161331926819; sanctions screening clear. Should we approve this vendor?');
  assert.equal(b.vendor, 'Northwind GmbH'); assert.equal(of(b, 'bank account'), 'failed'); assert.match(b.answer, /held by NW Trading Ltd, not Northwind GmbH/);
  const c = await ask('Invoice from Acme Tools Ltd asks us to pay IBAN GB29NWBK60161331926819, beneficiary Acme Tools Holdings Inc. OK?');
  assert.equal(of(c, 'bank account'), 'failed');
  // the same entity, with its ending spelled another way or left off, is not failed
  assert.notEqual(of(await ask('Pay supplier Acme Tools Limited: IBAN GB29NWBK60161331926819, account holder Acme Tools Ltd. Is that fine?'), 'bank account'), 'failed');
  assert.notEqual(of(await ask('Our supplier Acme Tools Ltd sent IBAN GB29NWBK60161331926819, account name Acme Tools. Is that fine?'), 'bank account'), 'failed');
});
