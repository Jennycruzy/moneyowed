// Questions that bring their own facts, in everyday wording (src/told.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { worked } from '../src/worked.js';
import { nameIn, secondTry, withSecondTry } from '../src/told.js';

const BLANK = { 'sla-terms': 'SLA NOT ASSESSED: x', links: 'NOT VERIFIED: the question gives no order amount', provider: 'No provider held in this record is named in the question. Held: GitHub, Jira.', outages: 'NOT ASSESSED: the question gives no address', vendor: 'The question names no vendor and gives no tax number', 'invoice-match': 'NOT RECONCILED YET: x' };
const ask = (u, q, body = {}) => worked(u, q, { answer: BLANK[u] || 'x', ...body });
const says = (u, q, re, body) => { const r = ask(u, q, body); assert.ok(r, `no answer: ${q}`); assert.match(r.answer, re); return r; };

test('service levels: ticket times, counts, clock times and loose wording', () => {
  says('sla-terms', "The help desk must close 80% of P1 tickets within 4 hours. This week's five P1 tickets took 3h10m, 2h45m, 4h05m, 1h20m and 3h59m. Did it meet the target?", /^SLA MET: 4 of 5/);
  says('sla-terms', 'A courier promises 95% of parcels delivered within 2 days. In December it delivered 1,842 parcels within 2 days and 118 late. Was the promise kept?', /SLA NOT MET.*93\.98%/);
  says('sla-terms', 'First reply within 30 minutes. A ticket opened at 23:50 on 4 December got its first reply at 00:25 on 5 December. Within the SLA?', /SLA NOT MET.*35 min/);
  says('sla-terms', '4-hour SLA. Ticket opened 22:15, resolved 01:40 the next day. Met?', /SLA MET.*3 h 25 min/);
  says('sla-terms', 'uptm sla 99.5 / feb 2027 / down 3 hrs 10 min plus another 25 min, 30 of those mins was agreed maintenance which doesnt count - ok or not ok?', /SLA MET: uptime was 99\.5412%/);
  says('sla-terms', 'Is a 97% SLA good?', /WEAK.*21 h 36 min in a 30-day month/);
});
test('a credit per hour, its cap, and bands with the downtime given', () => {
  const q = 'The contract gives a 5% credit for each full hour of downtime, capped at 50%. The service was down 3 hours 40 minutes and the monthly fee is EUR 2,000. What is the credit?', r = says('sla-terms', q, /15%, which is EUR 300\.00/, { answer: 'SLA MET: the service over one month delivered 99.4907% uptime against a 50% target.', compliant: true });
  assert.equal(r.compliant, null);
  says('sla-terms', 'We get 10% credit per started hour of outage, maximum 30%. Outage lasted 2 h 5 min, fee $1,200 a month. How much?', /30%, which is USD 360\.00/);
  says('sla-terms', 'The credit is capped at 50% of the fee. Uptime was 99.4907%. Met?', /^SLA NOT ASSESSED/, { answer: 'SLA MET: x delivered 99.4907% uptime against a 50% target.' });
  says('sla-terms', 'Service credits: 10% of the monthly fee if uptime is below 99.9%, 25% if below 99.0%, 100% if below 95%. The fee is $8,400. November 2026 had 8 hours 12 minutes of downtime. What credit are we owed?', /25%, which is USD 2,100\.00/);
});
test('orders: budget, approvals, one person twice, two prices', () => {
  const r = says('links', 'Order of 15 laptops at $1,180 each. Remaining budget: $17,000. Does it fit?', /^NO, IT DOES NOT FIT.*17,700\.00/, { answer: 'VERIFIED on the stated figures: for this order, USD 1,180 fits', verified: true, amount: 1180 }); assert.equal(r.verified, false);
  says('links', 'We want 40 chairs at $95 each plus 10% GST. There is $4,000 left in the budget. Enough?', /4,180\.00/);
  says('links', 'Requester: J. Ortiz. Approver: J. Ortiz. Is this order properly approved?', /^NO, NOT PROPERLY APPROVED/); assert.equal(ask('links', 'Raised by Dana Cole, approved by Dan Cole. Can we release it?'), null);
  says('links', 'An order needs two approvals above $25,000. This one is for $31,500 and only the department head signed. Is it ready to send?', /^NO, NOT READY/);
  says('links', 'Orders over EUR 10,000 need three approvals. This one is EUR 12,400 and two managers have signed. Can it go out?', /only 2 are given/);
  says('links', 'po says 250 pcs @ 3.40, supplier confirmation says 250 @ 3.04, same order, which one is off', /difference of 90\.00 \(0\.36 a unit\)/);
  const ok = { answer: 'VERIFIED on the record quoted in the question: x', verified: true, amount: 35904 }; assert.equal(ask('links', 'Confirm purchase order 131905 for AGUILAR CONSULTANTS LLC at $35,904.00.', ok), null);
  assert.equal(ask('links', 'PO is for 6 months of courier services at GBP 1,500/month. Invoice for March: GBP 1,500.', { ...ok, amount: 1500 }), null);
});
test('uptime from checks, places, ports and a stated rule', () => {
  says('provider', 'We pinged the server every 5 minutes for 24 hours and 9 pings failed. What uptime is that, and does it clear 97%?', /96\.875%: NO/);
  says('provider', 'Checks every 10 minutes in February 2026, 20 failures. Did we reach 99.5%?', /99\.504%: YES/);
  says('provider', 'Three probes: London 200 OK, Frankfurt 200 OK, Sydney timeout. Is the server up?', /^UP, WITH A REGIONAL PROBLEM/);
  says('provider', 'Ping to our server works but port 443 times out. Is the server down?', /^THE MACHINE IS UP/);
  says('provider', 'What does 99.9% uptime mean in hours per year?', /8\.76 HOURS/);
  says('provider', 'cloudflr had probs on 18 nov 2025 ??', /^NOT KNOWN HERE: Cloudflare/); assert.equal(ask('provider', 'Was GitHub down on 3 December 2026?'), null);
  says('outages', 'Our /healthz returns 200 {"status":"ok","queue_lag_s":940}. The rule is: unhealthy if queue lag exceeds 600 seconds. Healthy?', /^UNHEALTHY.*940/);
  says('outages', 'We made 20 calls, 3 failed. Rule: healthy only if the error rate is below 10%. Verdict?', /^UNHEALTHY.*15%/, { answer: 'UPTIME 85%: 17 of 20 probes succeeded.', uptime_pct: 85 });
  says('ip-reputation', 'Is 999.12.4.1 malicious?', /^NOT A VALID IP/, { answer: 'NOT CHECKED: no address' }); assert.equal(ask('ip-reputation', 'Is 10.1.2.3 malicious?', { answer: 'NOT MALICIOUS, NOT A PUBLIC ADDRESS: x' }), null);
});
test('suppliers, invoices and quoted records', () => {
  says('vendor', 'Supplier Kestrel Parts GmbH: its insurance certificate expired on 30 June 2026 and the invoice is dated 12 August 2026. Approve?', /^NO.*43 days before/);
  says('vendor', 'Contract: Northgate Supplies Ltd. Tax certificate: Northgate Supply Group Ltd. Same company?', /^NOT CONFIRMED/); says('vendor', 'Is "Brightline Foods Limited" the same company as Brightline Foods Ltd?', /^THE NAMES MATCH/);
  says('invoice-match', 'The bank shows a payment of $7,425 and the invoice is $7,500. Terms allow 1% for early payment. Does it clear?', /^YES, IT RECONCILES/, { answer: 'DOES NOT RECONCILE: 1 point does not tie out' });
  says('invoice-match', 'Invoice $1,000. Customer paid $970 and took a 2% early payment discount. Right?', /USD 10\.00 too little/); assert.equal(ask('invoice-match', 'Invoice $500 including 20% VAT, paid $500. OK?', { answer: 'RECONCILES' }), null);
  says('invoice-match', 'The order price is 14.00 a unit and the invoice bills 14.35 for 200 units. We accept price differences up to 3%. Pass?', /^PASS.*2\.5%.*70\.00/);
  says('invoice-match', 'Supplier statement says we owe 4,300. Our ledger says 3,850. A 450 invoice dated 30 December has not reached us yet. Does that explain the gap?', /^YES, IT EXPLAINS/);
  says('dns', 'Zone example.org contains: @ 3600 IN MX 10 mail.example.org. and mail 3600 IN A 203.0.113.9. Which IP address receives its mail?', /^203\.0\.113\.9/); says('dns', 'Given these records: www IN CNAME web.example.com. and web.example.com. IN A 198.51.100.7, what does www.example.com resolve to?', /^198\.51\.100\.7/);
  says('link-check', 'URLhaus lists http://files-badhost.test/x.exe as online, threat malware_download. Is it safe to download?', /^NO, DO NOT OPEN/); says('cve', 'How severe is CVE-2024-99999999?', /^NO SUCH RECORD/); says('filings', 'What does a company have to report under Form 8-K item 4.02?', /no longer be relied on/, { status: 'explained' });
});
test('a second try reads the name, number or ticker as people write it', async () => {
  for (const [q, n] of [['Our client Ali Hassan, born 3 March 1994, Canadian. Is he the sanctioned person?', 'Ali Hassan'], ['We are about to pay Maria Gonzalez in Madrid. Any sanctions hit?', 'Maria Gonzalez'], ['kim jong un - screen pls, sdn?', 'Kim Jong Un'], ['Is the supplier sanctioned?', null], ['is my client on a sanctions list?', null]]) assert.equal(nameIn(q), n);
  assert.equal(secondTry('vendor', { question: 'lu20260743 - whose vat is this' }, { status: 'details_missing' }).vat_number, 'LU20260743'); assert.equal(secondTry('filings', { question: 'nvda last qtrly report' }, { status: 'company_missing' }).entity, 'NVDA'); assert.equal(secondTry('filings', { question: 'last report filed?' }, { status: 'company_missing' }), null);
  assert.equal(secondTry('links', { question: 'Which suppliers did the Australian Taxation Office sign contracts with in December 2025?' }, { status: 'no_links_on_record' }).organisation, 'Australian Taxation Office');
  const first = { status: 'name_missing', answer: 'none' }; assert.equal(await withSecondTry('sanctions', async () => first, { question: 'pay Maria Gonzalez' }), first);
  assert.equal((await withSecondTry('sanctions', async (q) => (q.name ? { status: 'no_match', answer: q.name } : first), { question: 'pay Maria Gonzalez' })).answer, 'Maria Gonzalez');
});
