import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factCase, plainClauses } from '../src/contractfacts.js';
import { answerObligations } from '../src/obligations.js';

test('a payment schedule is read against the audit date', () => {
  const a = factCase('SOW milestones: A1 $8k due 2026-03-01 (paid); A2 $12k due 2026-04-10 (unpaid, work completed 2026-04-02); A3 $5k due 2026-09-01. Audit as of 2026-04-30.');
  assert.equal(a.verdict, 'Partially compliant'); assert.match(a.summary, /A2 \(\$12k\).*20 days late/); assert.match(a.summary, /A3 \(\$5k\) is not due until/);
});
test('fee instalments are added up, and a wrong one is named', () => {
  const t = (x) => `The total fee is €50,000.00 (EUR), payable as follows: 40% (€20,000.00) on signing; 60% (€${x}) on acceptance of the portal. Each invoice is payable within 20 days of issue. Provider shall deliver the following: (a) the portal, due May 4, 2026.`;
  assert.match(factCase(t('30,000.00')).summary, /add up to the total/); assert.match(factCase(t('29,000.00')).summary, /do not add up/);
});
test('clock times against an hours limit, both ways and across a weekend', () => {
  const q = (b) => `The contract requires notice no later than 24 hours after discovery. The vendor discovered it Saturday 20:00 UTC and gave notice ${b} UTC. Breach?`;
  assert.equal(factCase(q('Sunday 19:00')).verdict, 'Compliant');
  const late = factCase(q('Monday 08:00')); assert.equal(late.verdict, 'Non-compliant'); assert.match(late.summary, /36 hours, 12 hours late/);
});
test('a stepped credit stops at its cap', () => {
  const q = (u) => `"Vendor guarantees 99.5% monthly uptime; 10% service credit per 0.5% below SLA, capped at 30% of monthly fee ($2,000/mo)." Actual uptime was ${u}%.`;
  assert.match(factCase(q('98.5')).summary, /2 steps, a 20% credit = \$400/); assert.match(factCase(q('96')).summary, /70% credit = \$600.*cut to 30%/); assert.equal(factCase(q('99.7')).verdict, 'Compliant');
});
test('cover below the requirement and a missing endorsement', () => {
  const a = factCase('"Contractor shall maintain General Liability of $1,000,000 per occurrence and Cyber Liability of $2,000,000, naming Client as Additional Insured." Submitted COI shows CGL $1M, Cyber $1.5M, Additional Insured not listed.');
  assert.equal(a.verdict, 'Non-compliant'); assert.match(a.summary, /\$500,000 short/); assert.match(a.summary, /meets \$1,000,000/);
});
test('a cure inside the period removes the ground to terminate; a late cure does not', () => {
  const q = (d) => `A material breach may end the contract if not cured within 10 days after notice. Notice given 3 May, cured ${d} May, the other party terminated 20 May.`;
  assert.match(factCase(q(11)).summary, /8 days, inside.*no ground/); assert.match(factCase(q(17)).summary, /14 days, outside.*open to the other party/);
});
test('a direct question is answered by the clause that forbids it', () => {
  const a = factCase('Review Section 4: "Reseller shall not advertise the Products below the list price; Reseller may bundle them." Can Reseller advertise Products below list price in a sale?');
  assert.match(a.summary, /No\. The clause that decides it reads "Reseller shall not advertise/);
  assert.equal(factCase('Review Section 4: "Reseller may bundle the Products with its own services at any time." Can Reseller bundle Products with services?'), null);
});
test('terms without a duty verb and Indonesian clauses are read, not called missing', async () => {
  const a = await answerObligations({ contract: 'Tenant deposit is non-refundable, and lease auto-renews for 12 months unless notice is received 60 days prior.' });
  assert.equal(a.obligations.length, 2); assert.match(a.summary, /60 days prior/); assert.doesNotMatch(a.summary, /No contract text/);
  const b = plainClauses("Klausul 2: 'Penyewa wajib membayar dalam 7 hari setelah tagihan diterima.'"); assert.match(b.obligations[0], /^MUST \| Penyewa/); assert.equal(b.deadlines.length, 1);
  assert.match((await answerObligations({ contract: 'For a hotel booking agreement, case 2 concerns a failed retry. determine the binding duty.' })).summary, /No contract text was given/);
});
