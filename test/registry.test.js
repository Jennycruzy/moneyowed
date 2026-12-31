import test from 'node:test';
import assert from 'node:assert/strict';
import { answerRegistry, readAsk, sift, legal, core, readUkPage } from '../src/registry.js';

const G = (o) => ({ status: 'active', active: true, leiState: 'ISSUED', other: [], former: [], src: 'LEI register (GLEIF)', ...o });
const uk = [{ name: 'ACME TOOLS LIMITED', id: '01234567', active: true, status: 'Active', born: '1990-02-03', address: '1 High Street, Leeds', former: ['OLD TOOLS LTD (until 2001-01-01)'], land: 'GB', src: 'Companies House (UK)' }, { name: 'ACME TOOLS HOLDINGS LIMITED', id: '07654321', active: true, status: 'Active', land: 'GB', src: 'Companies House (UK)' }];
const sources = (over = {}) => ({ lands: { GB: { id: /^\d{8}$/, register: 'Companies House (UK)', byId: async (n) => uk.find((x) => x.id === n) || null, byName: async () => uk, people: async () => ({ officers: [{ name: 'DOE, Jane', role: 'Director' }] }) } }, lei: { byLei: async () => null, byNo: async () => [], byName: async () => [], parent: async () => null }, sec: async () => null, ...over });
const ask = (question, s, more = {}) => answerRegistry({ question, ...more }, { sources: s || sources() });

test('a UK company by number and by name, with directors only when asked', async () => {
  const a = await ask('What is the incorporation status and registered agent for UK company number 1234567?'); assert.equal(a.legal_name, 'ACME TOOLS LIMITED'); assert.equal(a.active, true); assert.equal(a.incorporated, '1990-02-03'); assert.match(a.answer, /not a registered agent/); assert.equal(a.officers, null);
  const b = await ask('Who are the directors of Acme Tools Ltd in the UK?'); assert.equal(b.registration_id, '01234567'); assert.match(b.answer, /DOE, Jane \(Director\)/);
});
test('a number that belongs to someone else is a mismatch, an unknown company is not guessed', async () => {
  const a = await ask('Does company number 01234567 belong to Borealis Foods Ltd?'); assert.equal(a.status, 'mismatch'); assert.match(a.answer, /^MISMATCH: number 01234567 belongs to ACME TOOLS LIMITED, not Borealis Foods Ltd/);
  const b = await ask('UK register record of Borealis Foods Ltd'); assert.equal(b.status, 'not_found'); assert.equal(b.legal_name, null); assert.match(b.answer, /No details are guessed/);
  assert.equal((await ask('What is a company register?')).status, 'company_missing');
});
test('the ending and words such as Holdings make a different company', () => {
  const rows = [{ name: 'TESLA HOLDINGS, LLC' }, { name: 'TESLA LLC' }]; assert.equal(sift(rows, 'Tesla, Inc.').hit.length, 0); assert.equal(sift(rows, 'Tesla').hit.length, 1);
  assert.equal(legal('Siemens Aktiengesellschaft'), legal('Siemens AG')); assert.equal(core('ESET, spol. s r.o.'), 'eset'); assert.equal(core('Aktiebolaget Volvo'), core('Volvo AB')); assert.equal(legal('Acme Limited'), legal('ACME LTD.'));
});
test('several companies with one name are listed and none is picked', async () => {
  const two = [G({ name: 'NOVA GMBH', id: 'HRB 1', land: 'DE', place: 'DE', lei: 'A' }), G({ name: 'Nova GmbH', id: 'FN 2', land: 'AT', place: 'AT', lei: 'B' })], s = sources(); s.lei.byName = async () => two;
  const a = await ask('Registry record for Nova GmbH', s); assert.equal(a.status, 'several_found'); assert.equal(a.legal_name, null); assert.match(a.answer, /HRB 1.*FN 2/);
});
test('a lapsed LEI entry alone does not show that a company is active', async () => {
  const s = sources(); s.lei.byName = async () => [G({ name: 'Gonebust AG', id: 'HRB 9', land: 'DE', place: 'DE', lei: 'X', leiState: 'LAPSED' })];
  const a = await ask('Is Gonebust AG in Germany active?', s); assert.equal(a.active, null); assert.match(a.answer, /STATUS NOT CONFIRMED/);
});
test('a former name is recognised, and a register that is down is said', async () => {
  const s = sources(); s.lands.GB.byName = async () => [{ ...uk[0], was: 'OLD TOOLS LTD' }]; s.lei.byNo = async () => { throw new Error('down'); };
  const a = await ask('UK registry status of Old Tools Ltd', s); assert.equal(a.legal_name, 'ACME TOOLS LIMITED'); assert.match(a.answer, /name asked about is one it used before/); assert.match(a.answer, /Not read just now: the LEI register/);
});
test('the question is read for name, number and country', () => {
  const r = (question, more) => { const { name, no, land } = readAsk({ question, ...more }); return [name, no, land]; };
  assert.deepEqual(r('What is the official registration of Apple Inc. in California?'), ['Apple Inc.', null, 'US-CA']); assert.deepEqual(r('company 552 032 534 France'), ['', '552 032 534', 'FR']);
  assert.deepEqual(r('Check status', { company: '00445790', jurisdiction: 'United Kingdom' }), ['', '00445790', 'GB']); assert.deepEqual(r('Is Danone registered in France?'), ['Danone', null, 'FR']); assert.deepEqual(r('Look it up', { company: 'Tesco PLC (00445790)', jurisdiction: 'UK' }).slice(0, 1), ['Tesco PLC']);
});
test('the Companies House page is read for a company that is no longer live', () => {
  const x = readUkPage('<p class="heading-xlarge">OLD CO LTD</p><dt>Registered office address</dt> <dd class="t">1 Road, York</dd><dd id="company-status">Dissolved</dd><dd id="cessation-date">4 May 2020</dd><dd id="company-creation-date">1 March 2010</dd>', '01111111'); assert.equal(x.active, false); assert.equal(x.ended, '2020-05-04'); assert.equal(x.address, '1 Road, York');
});
test('the registry outweighs an old copy, and an LEI question gets the LEI standing', async () => {
  const a = await ask("An aggregator page, updated three years ago, says fictional 'Quantum Basket LLC' is active, but the official registry now says dissolved. Which wins?"); assert.match(a.answer, /^THE OFFICIAL REGISTRY WINS\. Treat Quantum Basket LLC as dissolved/); assert.equal(a.active, false);
  const s = sources(); s.lei.byName = async () => [G({ name: 'Solid SE', id: 'HRB 5', land: 'DE', place: 'DE', lei: 'L1', renew: '2027-05-01', lou: 'LOU9', address: 'A', hq: 'B' })]; s.lei.issuer = async () => 'Some Issuer';
  const b = await ask('GLEIF record of Solid SE in Germany: LEI status, headquarters and managing LOU', s); assert.match(b.answer, /registration status ISSUED, next renewal 1 May 2027, managed by Some Issuer \(LOU LOU9\)/); assert.match(b.answer, /Headquarters: B/);
});
test('a company whose address is abroad is found by the law it is under', async () => {
  const { inLand } = await import('../src/registry.js'), rec = (j) => ({ attributes: { lei: 'X', registration: {}, entity: { legalName: { name: 'F N.V.' }, jurisdiction: j, legalAddress: { country: 'IT' }, status: 'ACTIVE' } } }), read = async (u) => (/legalAddress/.test(u) ? { data: [] } : { data: [rec('NL'), rec('US-DE')] }); const a = await inLand('x?y=1', 'NL', 5, read); assert.equal(a.length, 1); assert.equal(a[0].name, 'F N.V.');
});

test('a lapsed LEI entry says since when, what that often means and where to settle it', async () => {
  const s = sources(), now = new Date('2026-12-31T12:00:00Z'); s.lei.byName = async () => [G({ name: 'Gonebust AG', id: 'HRB 9', land: 'DE', place: 'DE', lei: 'X', leiState: 'LAPSED', renew: '2020-11-13' })];
  const a = await answerRegistry({ question: 'Is Gonebust AG still an active company in Germany?' }, { sources: s, now });
  assert.equal(a.active, null); assert.match(a.answer, /STATUS NOT CONFIRMED \(the LEI register lists it as active, but that entry has not been renewed since 13 November 2020, 6 years ago/); assert.match(a.answer, /read the company's own register, under number HRB 9: an insolvency or a strike-off is recorded there/);
  // lapsed a few months ago: out of date, with no talk of insolvency
  s.lei.byName = async () => [G({ name: 'Slowpay GmbH', id: 'HRB 7', land: 'DE', place: 'DE', lei: 'Y', leiState: 'LAPSED', renew: '2026-08-01' })];
  const b = await answerRegistry({ question: 'Is Slowpay GmbH in Germany active?' }, { sources: s, now }); assert.match(b.answer, /has not been renewed since 1 August 2026, so it is out of date/); assert.doesNotMatch(b.answer, /insolvent or been merged/);
  // a current entry keeps its plain status
  s.lei.byName = async () => [G({ name: 'Fineco AG', id: 'HRB 5', land: 'DE', place: 'DE', lei: 'Z', leiState: 'ISSUED', renew: '2027-05-01' })];
  const c = await answerRegistry({ question: 'Is Fineco AG in Germany active?' }, { sources: s, now }); assert.match(c.answer, /Fineco AG: ACTIVE/); assert.doesNotMatch(c.answer, /To settle it/);
});
