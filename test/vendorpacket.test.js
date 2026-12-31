import test from 'node:test';
import assert from 'node:assert/strict';
import { packetCheck, nameQuestion, taxForm, readPacket } from '../src/vendorpacket.js';

const P = (o = {}) => `Verify Brightwell Tools Limited as one combined pass or fail. Vendor packet: - Legal name: Brightwell Tools Limited - Country: United Kingdom - Snapshot date: 2026-10-10 - Bank confirmation account holder: ${o.holder || 'Brightwell Tools Ltd'} - ISO 9001:2015 certificate: QMS-2024-1 - Expires: ${o.expires || '2026-10-10'}${o.noExtract ? '' : ` - Registry extract name: ${o.reg || 'Brightwell Tools Limited'}`} - Registry number: 09871797 - Tax ID (VAT): ${o.vat || 'GB195225354'} - Sanctions screening (2026-10-10): ${o.screen || 'no hits on OFAC SDN, EU consolidated or UN lists'} - Policy: suffix equivalents Ltd/Limited and Inc/Incorporated match; a certificate is valid through its expiry date; any sanctions hit holds the supplier.`;

test('a packet where every check is evidenced passes; Ltd and Limited are the same name, and a certificate is good on its last day', () => {
  const a = packetCheck(P()); assert.equal(a.status, 'packet_pass'); assert.equal(a.checks.length, 5); assert.ok(a.checks.every((c) => c.result === 'pass')); assert.match(a.answer, /^COMBINED RESULT: PASS for Brightwell Tools Limited/);
});
test('each planted fault is named as the failing check', () => {
  assert.deepEqual(packetCheck(P({ holder: 'Brightwell Holdings Ltd' })).failing_checks, ['bank account']);
  assert.deepEqual(packetCheck(P({ expires: '2026-10-09' })).failing_checks, ['certificate']);
  assert.deepEqual(packetCheck(P({ reg: 'Brightwell Tool Limited' })).failing_checks, ['registration']);
  assert.deepEqual(packetCheck(P({ screen: '1 possible match on the EU consolidated list' })).failing_checks, ['sanctions']);
  assert.deepEqual(packetCheck(P({ noExtract: true })).failing_checks, ['registration']);
  assert.deepEqual(packetCheck(P({ holder: 'Other Co', expires: '2020-01-01' })).failing_checks, ['bank account', 'certificate']);
});
test('fields are read whatever their order, and a label with a colon inside it stays whole', () => {
  const p = readPacket('Vendor packet: - Legal name: Orchard Chemicals Ltd - Country: India - Snapshot date: 2026-11-23 - ISO 9001:2015 certificate: QMS-2025-18737 - Issued: 2025-03-30 - Bank IFSC: YTKH0586085 - Account number: 992571965440 - Tax ID (GSTIN): 24MBNCA7209F1Z0 - Bank confirmation account holder: Orchard Chemicals Ltd - Expires: 2028-03-29 - CIN: L38913NT2006PTC346494 - Sanctions screening (2026-11-16): no hits on OFAC SDN, EU consolidated or UN lists - Policy: any sanctions hit holds the supplier.');
  assert.equal(p.iso.label, 'ISO 9001:2015 certificate'); assert.equal(p.expires, '2028-03-29'); assert.equal(p.holder, 'Orchard Chemicals Ltd'); assert.equal(p.regNo.label, 'CIN'); assert.equal(p.screenDate, '2026-11-16');
});
test('a tax number in the wrong form or with a wrong check character fails the tax check, with the reason', () => {
  assert.match(taxForm('DE04220716', 'Tax ID (VAT)'), /not in the form of a DE VAT number \(DE and 9 digits\); it has 8/);
  assert.match(taxForm('24MBNCA7209F1Z0', 'Tax ID (GSTIN)'), /should end in E, not 0/); assert.equal(taxForm('24MBNCA7209F1ZE', 'Tax ID (GSTIN)'), null); assert.equal(taxForm('DE136695976', 'VAT'), null);
  const a = packetCheck(P({ vat: 'DE04220716' })); assert.equal(a.status, 'packet_fail'); assert.deepEqual(a.failing_checks, ['tax number']); assert.match(a.answer, /^COMBINED RESULT: FAIL for Brightwell Tools Limited\. Failing check: tax number \(VAT number DE04220716 is not in the form of a DE VAT number/);
  const b = packetCheck('Does Orchard Chemicals Ltd pass all onboarding checks? Vendor packet: - Legal name: Orchard Chemicals Ltd - Country: India - Snapshot date: 2026-11-23 - ISO 9001:2015 certificate: QMS-2025-18737 - Issued: 2025-03-30 - Bank IFSC: YTKH0586085 - Account number: 992571965440 - Tax ID (GSTIN): 24MBNCA7209F1Z0 - Bank confirmation account holder: Orchard Chemicals Ltd - Expires: 2028-03-29 - CIN: L38913NT2006PTC346494 - Sanctions screening (2026-11-16): no hits on OFAC SDN, EU consolidated or UN lists - Policy: any sanctions hit holds the supplier.');
  assert.deepEqual(b.failing_checks, ['tax number', 'registration']); assert.match(b.answer, /Failing check: tax number \(the check character of GSTIN 24MBNCA7209F1Z0 does not compute \(it should end in E, not 0\), so it cannot be a valid number as written[^.]*\)\. Not evidenced: registration \(CIN /);
  // a well-formed number still passes
  assert.equal(packetCheck(P({ vat: 'GB195225354' })).status, 'packet_pass'); assert.equal(packetCheck(P({ vat: 'DE136695976' })).status, 'packet_pass');
});
test('no packet, no packet answer; and the legal name is the one for the contract', () => {
  assert.equal(packetCheck('Quick vendor check before payment. Assess Aurora Wholesale Limited: are the tax and bank identifiers valid?'), null);
  assert.equal(nameQuestion('Is Aurora Wholesale Limited a registered company?'), null);
  assert.match(nameQuestion("A supplier's trading name (nome fantasia) differs from its razão social. Which one is the registered legal name for contracting?").answer, /^THE RAZÃO SOCIAL\./);
  assert.match(nameQuestion('Our vendor invoices under a DBA. Which name goes on the contract, the DBA or the legal name?').answer, /^THE REGISTERED LEGAL NAME\./);
});

test('who keeps a kind of company or tax number is answered when no number is given', async () => {
  const { whichRegister } = await import('../src/vendorpacket.js'), { answerVendor } = await import('../src/vendor.js');
  const a = await answerVendor({ question: 'Which registry must a Brazilian company consult to confirm a CNPJ is active (situação cadastral ativa)?' });
  assert.equal(a.status, 'explained'); assert.match(a.answer, /^THE RECEITA FEDERAL DO BRASIL\. For a CNPJ, /); assert.match(a.answer, /has to read ATIVA/);
  assert.match(whichRegister("How do we verify that an Indian supplier's GSTIN is active?").answer, /^THE GST PORTAL OF INDIA/);
  assert.match(whichRegister('Where can I check that an EU VAT number is valid before zero-rating an invoice?').answer, /^VIES, the European Commission's VAT Information Exchange System\. For an EU VAT number/);
  assert.match(whichRegister('Who issues an EIN and can we look one up?').answer, /there is no public lookup of an EIN/);
  assert.match(whichRegister('Which registry shows whether a UK company is still active?').answer, /^COMPANIES HOUSE\./);
  // a number to check, or a question about one company, goes to the checks themselves
  assert.equal(whichRegister('Verify CNPJ 11.222.333/0001-81 for Acme Ltda. Which registry says it is active?'), null);
  assert.equal(whichRegister('Is Acme Ltd a real company?'), null); assert.equal(whichRegister("What is our supplier's VAT number?"), null);
});

test('the valid field is false only when the tax number breaks its own form', () => {
  assert.equal(packetCheck(P({ vat: 'DE04220716' })).valid, false); assert.equal(packetCheck(P()).valid, null); assert.equal(packetCheck(P({ holder: 'Other Co' })).valid, null);
});
