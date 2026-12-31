import test from 'node:test';
import assert from 'node:assert/strict';
import { worked } from '../src/worked.js';
import { withGeneral, withPast, vectorPart } from '../src/general.js';
import { sift, readAsk } from '../src/registry.js';
import { ukNumber } from '../src/vendor.js';
import { readAsk as readFiling } from '../src/filings.js';

const now = new Date('2026-12-31T12:00:00Z');
const NONE = { 'sla-terms': 'SLA NOT ASSESSED: x', links: 'NOT VERIFIED: the question gives no order amount', provider: 'No provider held in this record is named', outages: 'NOT ASSESSED: x', triage: 'NOT RANKED: x', 'invoice-match': 'NOT RECONCILED YET: x', 'security-review': 'NOT REVIEWED: x', 'payment-number': 'National bank codes: x', dns: 'x' };
const ask = (unit, q, answer = NONE[unit]) => worked(unit, q, { answer }, now), says = (unit, q, re, answer) => assert.match(ask(unit, q, answer)?.answer || '(none)', re, q), silent = (unit, q, answer) => assert.equal(ask(unit, q, answer), null, q);

test('service levels: an excluded outage, shares, business hours and credit bands', () => {
  const r = ask('sla-terms', 'Contract: 99.9% monthly availability. In September we had outages of 17, 12 and 19 minutes; the 12 minute one was inside an agreed maintenance window that does not count. Did they meet it?', 'SLA NOT MET: x'); assert.equal(r.compliant, true); assert.equal(r.uptime_pct, 99.9167);
  silent('sla-terms', 'SLA 99.9%. In May there were outages of 10, 20 and 30 minutes. The 20 minute outage happened during unplanned maintenance. Was the SLA met?', 'SLA NOT MET: x');
  silent('sla-terms', 'SLA 99.9%. In May there were outages of 20, 20 and 30 minutes. The 20 minute one was in maintenance. Met?', 'SLA NOT MET: x');
  says('sla-terms', 'P1 tickets must be resolved within 4 hours in 95% of cases. We had 63 P1 tickets and 4 took longer. Was the SLA met?', /^SLA NOT MET: 59 of 63 .* 93\.65%/);
  says('sla-terms', '78 of 80 support tickets were answered within the agreed one hour. The SLA requires 97%. Met?', /^SLA MET: 78 of 80 .* 97\.5%/);
  says('sla-terms', 'Ticket opened Friday 16:30, first reply Monday 09:20. SLA is first reply within 2 business hours, business hours 09:00 to 17:00 Monday to Friday. Met?', /^SLA MET: .* is 50 min of business time/);
  says('sla-terms', 'Logged Thursday 15:00, fixed Friday 11:30. Fix time 4 working hours, office hours 9am to 5pm Monday to Friday. Met?', /^SLA NOT MET: .* 4 h 30 min/);
  says('sla-terms', 'Service credit is 10% below 99.9% and 25% below 99.0%. Uptime was 98.7% and the monthly fee is $8,200. What credit are we owed?', /^CREDIT OWED: 25%, which is USD 2,050\.00/, 'SLA NOT MET: x');
  says('sla-terms', 'Uptime was 99.2% last month against a 99.9% SLA. The contract gives a 10% credit under 99.9% and 30% under 99%. The monthly bill is $5,000. How much credit?', /^CREDIT OWED: 10%, which is USD 500\.00/);
  says('sla-terms', 'Credits: 10% if availability is under 99.9%, 25% if under 99%. Availability was 99.93%. Our bill is $900. Credit?', /^NO CREDIT DUE/);
  silent('sla-terms', 'Credit is 10% below 99.9%, capped at 30% of the fee. Uptime was 98%, fee $100.');
});
test('orders: approval limits and delivery tolerances', () => {
  says('links', 'Our buyer can approve up to GBP 10,000. The order is 230 headsets at GBP 45.50 each. Can the buyer approve it alone?', /^NO, OVER THE LIMIT: 230 × 45\.50 = GBP 10,465\.00, GBP 465\.00 over/);
  says('links', 'PO: 40 laptops at USD 1,150 each. My limit is USD 50,000. OK to sign?', /^YES, WITHIN THE LIMIT: .* USD 4,000\.00 under/);
  silent('links', 'Can a buyer approve 10 chairs at $200 each plus 8% tax with a $2,100 limit?'); silent('links', 'PO-7781 for USD 12,000, is it approved?');
  says('links', 'Supplier delivered 480 of the 500 valves ordered at $7.25 each. The PO allows a 3% short-delivery tolerance. Is it within tolerance and what is the shortfall worth?', /^NO, OUTSIDE TOLERANCE: .* 4%, .* USD 145\.00/);
  says('links', 'We ordered 1,000 boxes at EUR 3 each and received 1,040. The contract has a 5% tolerance. Accept?', /^WITHIN TOLERANCE: .*Accept it/, 'VERIFIED on the stated figures: x');
  silent('links', 'Ordered 50 tables, received 48, price tolerance 2%. Ok?');
});
test('uptime: places, clock times and single replies', () => {
  const r = ask('provider', 'Checks run from three cities: London 288 of 288 ok, Tokyo 288 of 288 ok, Sao Paulo 201 of 288 ok. Is the site down?'); assert.match(r.answer, /^NOT DOWN, A PARTIAL PROBLEM: Sao Paulo .* 69\.7917%\. Overall .* 89\.9306%/); assert.equal(r.is_up, true);
  says('provider', 'Our API server was unreachable from 22:47 on 3 March to 01:12 on 4 March. How long was it down, and what is its uptime for March?', /145 minutes.*UPTIME 99\.6752%/);
  says('provider', 'Our service had 3 hours 20 minutes of downtime in November. What was its uptime percentage?', /^UPTIME 99\.537%/);
  says('provider', 'Pings from Frankfurt fail but pings from Singapore and Virginia succeed. Is the server down?', /^NOT DOWN: it answers from Singapore and Virginia/);
  says('provider', 'From Berlin and Rome the site works, but requests from Lagos time out. Is our server down?', /Only Lagos cannot reach it/);
  silent('provider', 'Is github.com up?', 'Yes, https://github.com is up right now.');
  says('outages', 'GET /v1/status returned 429 with Retry-After: 30. Is the API down?', /^NOT DOWN, RATE LIMITED: .* wait 30 seconds/); says('outages', 'A gRPC health check returned NOT_SERVING while the HTTP port answers 200. Is the service healthy?', /^NOT HEALTHY/);
  says('outages', 'Our /health endpoint returns 503 with body {"status":"starting"} for 40 seconds after every deploy. Is this an outage?', /^NOT AN OUTAGE IF .* 40 seconds/, 'UNHEALTHY: HTTP 503');
  silent('outages', 'How many GitHub outages returned 502 in 2026?', 'GitHub published 314 closed incidents');
});
test('accounts: tax inside a total, two records, a closing balance', () => {
  says('invoice-match', 'An invoice total is 2,360 including 18% GST. What are the net amount and the tax?', /^NET 2,000\.00, GST 360\.00/); says('invoice-match', 'Invoice of EUR 11,900 includes 19% VAT. How much is the VAT?', /^NET EUR 10,000\.00, VAT EUR 1,900\.00/);
  silent('invoice-match', 'Invoice of USD 500, 10% tax added on top. What is the total tax?');
  says('invoice-match', 'Our ledger has INV-88 at 4,312 but the supplier statement shows 4,132. What went wrong?', /^DIFFERENCE 180\.00\. SWAPPED DIGITS/); says('invoice-match', 'Supplier statement says we owe 9,540. Our ledger says 9,450. Which is a likely cause?', /^DIFFERENCE 90\.00\. SWAPPED DIGITS/);
  says('invoice-match', 'The vendor statement says 8,310 and our ledger says 7,960. Why?', /^DIFFERENCE 350\.00\. The figures alone do not show/);
  says('invoice-match', 'Opening supplier balance $3,200, new invoices $7,450, credit note $600, payments made $6,000. What should the closing balance be?', /^CLOSING BALANCE USD 4,050\.00/); says('invoice-match', 'Opening balance 1,000, invoices 5,000, payments 4,500, closing balance 1,600 on the supplier statement. Is the closing balance right?', /^DOES NOT RECONCILE: .* 1,500\.00/);
});
test('what to fix first, passwords, sort codes, TTL', () => {
  says('triage', 'Critical RCE (CVSS 9.8) on a decommissioned server that is powered off, or a medium 6.5 auth bypass on the live payment portal. Which first?', /^FIRST: a medium 6\.5 auth bypass/); says('triage', 'We found an SQL injection on the public login page and an outdated jQuery on an internal wiki. Which should we fix first?', /^FIRST: an SQL injection/);
  says('triage', 'SQL injection on the public login page or stored XSS in an internal admin tool, which is more urgent?', /^\(none\)$|^FIRST: SQL injection/);
  const kev = 'FIX NOW: CVE-2023-46604, Apache ActiveMQ. exploited in the wild: in CISA KEV since 2023-11-02'; says('triage', 'Was CVE-2023-46604 in the CISA exploited list on 1 October 2023?', /^NO: .* added on 2 November 2023\. TODAY: FIX NOW/, kev); says('triage', 'Was CVE-2023-46604 in KEV on 1 December 2023?', /^YES: /, kev); silent('triage', 'Is CVE-2023-46604 in KEV?', kev); silent('triage', 'Prioritize patching CVE-2023-46604 using CISA KEV as of 2026-12-19.', kev);
  says('security-review', 'We store passwords as unsalted SHA-1. Is that acceptable?', /^NO, NOT ACCEPTABLE \(high, CWE-916 and CWE-759\)/); silent('security-review', 'Is bcrypt fine for passwords?'); silent('security-review', 'What is the difference between hashing and encrypting passwords with AES?');
  says('payment-number', 'Is UK sort code 20-00-00 valid?', /^FORMAT VALID, NOT CONFIRMED/); silent('payment-number', 'Is IBAN GB82 WEST 1234 5698 7654 32 valid?');
  says('dns', 'What does a TTL of 300 mean?', /300 seconds \(5 min\)/); silent('dns', 'What is the TTL of github.com?');
});
test('general answers added: requisition, uptime, KEV deadlines, dormant, vector parts, periods', () => {
  const g = (unit, q, a) => withGeneral(unit, q, { answer: a || NONE[unit] || 'NOT LOOKED UP: x' }).answer;
  assert.match(g('links', 'What is the difference between a purchase requisition and a purchase order?'), /internal request/); assert.match(g('links', 'Is it a problem if a supplier starts work before the purchase order is issued?'), /^Yes, it is a problem/); assert.match(g('provider', 'What is the difference between uptime and availability?'), /share of time users can really use it/);
  assert.match(g('triage', 'How quickly does CISA expect a KEV vulnerability to be fixed?'), /22-01/); assert.match(g('registry', 'What does it mean when a UK company is dormant?'), /no significant accounting transactions/); assert.match(g('security-review', 'What is the difference between hashing and encryption?'), /one-way/); assert.match(g('sla-terms', 'How many minutes can a 99.99% service be down in a quarter of 90 days?'), /12\.96 min/);
  assert.match(vectorPart('What does PR:N mean in a CVSS vector?'), /Privileges Required None/); assert.equal(vectorPart('Explain CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H'), null); assert.match(withPast('dns', 'What IP address did bbc.co.uk have on 5 May 2018?', { answer: 'bbc.co.uk: A: YES' }, now).answer, /^NOT KNOWN FOR 5 MAY 2018/);
});
test('names and numbers: a SIREN label, a trading name, a UK company number, an open range of dates', () => {
  assert.equal(readAsk({ question: 'What is the SIREN of Carrefour SA in France?' }).name, 'Carrefour SA');
  const row = (name, id, other = []) => ({ name, id, other, land: 'FR', active: true }); assert.deepEqual(sift([row('SODICRES', '1', ['CARREFOUR']), row('CARREFOUR', '2')], 'Carrefour SA').hit.map((x) => x.id), ['2']);
  assert.equal(ukNumber('Supplier Rolls-Royce plc gives company number 01003142.'), '01003142'); assert.equal(ukNumber('invoice 01003142'), null);
  const a = readFiling({ question: 'Has Netflix filed an 8-K under item 1.05 since the start of 2024?' }, now); assert.equal(a.from, '2024-01-01'); assert.ok(!a.to);
});
