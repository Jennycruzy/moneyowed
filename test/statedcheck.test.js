import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerStated } from '../src/statedcheck.js';
import { pastNote } from '../src/provider.js';
import { answerTerms } from '../src/slaterms.js';
import { checkOrder } from '../src/pocheck.js';
const now = new Date('2026-12-26T09:00:00Z');
const rec = (question, extra = {}) => answerStated({ question, ...extra }, 'record', { now }), api = (question, extra = {}) => answerStated({ question, ...extra }, 'history', { now });
const sla = (question, extra = {}) => answerTerms({ question, ...extra }, { now });
const po = (question) => checkOrder({ question }, { lookup: async () => null });

test('probe counts per region are added up, not probed', () => {
  const a = rec('Report for shop.harbour.example. Probes: Oslo 200 probes, 4 failed, latency 40 ms; Lima 50 probes, 1 failed, latency 210 ms.');
  assert.equal(a.uptime_pct, 98); assert.equal(a.is_up, null); assert.match(a.answer, /245 of 250.*slowest latency was Lima at 210 ms/);
  assert.equal(rec('Oslo 20 probes, 40 failed; Lima 50 probes, 1 failed.'), null);
});
test('a quoted reply is held against what the question requires', () => {
  assert.equal(api('Probe of billing: HTTP 200, response time 90 ms (limit 300 ms), dependencies [db=ok, queue=ok]. Status?').healthy, true);
  assert.match(api('Probe of billing: HTTP 200, response time 900 ms (limit 300 ms). Status?').answer, /^DEGRADED: 900 ms against a 300 ms limit/);
  assert.match(api('Probe of billing: HTTP 200, response time 90 ms (limit 300 ms), dependencies [db=down, queue=ok]. Status?').answer, /^DEGRADED: db is down/);
  assert.match(api('Probe of billing: HTTP 503, response time 90 ms (limit 300 ms). Status?').answer, /^UNHEALTHY: server error HTTP 503/);
  const over = api('GET /orders must return 200 and at most 1 item. Saved reply: 200, {"items":[{"id":1},{"id":2}]}. Pass?'); assert.equal(over.healthy, false); assert.match(over.answer, /^FAIL/);
});
test('a bare status code, an address and a provider question are left to the other paths', () => {
  for (const q of ['Schema check: HTTP 200, JSON', 'What is its health status?', 'Does https://example.com return HTTP 200 in under 300 ms?']) assert.equal(api(q), null, q);
  for (const q of ['Was AWS reporting an incident in ap-southeast-2 on 12 March 2026 at 04:00 UTC?', 'Was GitHub down for 3 hours last month?', 'Is https://example.com up?']) assert.equal(rec(q), null, q);
});
test('downtime against a commitment is judged on the figures even when a cloud region is named', () => {
  const q = (m) => rec(`In the 30-day review of the Sydney build cache (ap-southeast-2), unplanned downtime reached ${m} minutes against a 99.5% uptime commitment. Did it pass?`);
  assert.equal(q(300).compliant, false); assert.equal(q(300).uptime_pct, 99.3056); assert.equal(q(100).compliant, true); assert.equal(q(100).provider, undefined);
  assert.equal(rec('Review of the Lyon mirror (eu-west-3) (30 days, 43200 minutes total): unplanned downtime reached 230 minutes against a 99.5% uptime commitment. Did it pass?').uptime_pct, 99.4676);
});
test('a live check says when the question was about an earlier time', () => {
  assert.match(pastNote({ question: 'Was https://example.com online at 2026-11-25 17:35 UTC?' }, { now }).text, /not at the time asked/);
  assert.equal(pastNote({ question: 'What p95 did api.example show on 2026-10-02?' }, { now }).figure, true);
  // one reading asked for beside a time stamp is a live check: the note only says when it was taken
  for (const q of ['One availability reading for https://kernel.org/ at 2026-11-25 17:35 UTC, please.', 'Tell me the current HTTP status code and round-trip time for https://nginx.org/ as of 2026-11-25 17:35 UTC.', 'Hit https://www.arin.net/ once at 2026-11-25 17:35 UTC and tell me the outcome.', 'Would https://example.org/ pass a liveness check at 2026-11-25 17:35 UTC?', 'Does https://www.apache.org/ come back healthy on a single try at 2026-11-25 17:35 UTC?', 'Do a quick liveness probe of https://www.usa.gov/, current 2026-11-25 17:35 UTC.', 'Perform a single availability measurement on https://www.noaa.gov/ and report the result, current 2026-11-25 17:35 UTC.']) { const n = pastNote({ question: q }, { now }); assert.equal(n.figure, false, q); assert.match(n.text, /^The reading was taken live at /, q); }
  assert.equal(pastNote({ question: 'What was the average availability of https://example.com over the last 30 days before 2026-10-02?' }, { now }).figure, true);
  for (const q of ['Is https://example.com up?', 'Is https://example.com up right now (2026-11-26)?', 'Teaching a class today: is https://example.com up?']) assert.equal(pastNote({ question: q }, { now }), null, q);
});
test('several outages in a list, and the margin when it is asked for', () => {
  const a = sla('June 2026, Alder checkout. Target 99.5% monthly availability over 30 days. Incidents: 100 min, 80 min, 40 min; maintenance 90 min, not counted. Met, and by what margin?');
  assert.equal(a.compliant, false); assert.equal(a.uptime_pct, 99.4907); assert.match(a.lead, /3 h 40 min of downtime against 3 h 36 min allowed: 4 min over/);
  assert.equal(sla('Birch had 5 min unplanned downtime in a 30-day month, 1 P1 incident resolved in 3h vs 99.9% / 2h P1 resolution.').compliant, false);
  assert.equal(sla('Did Cedar maintain 99.9% uptime during March 2026?').compliant, null);
  assert.equal(sla('Cedar maintained 99.95% uptime in March 2026 against a 99.9% target.').compliant, true);
});
test('a share is counted from the listed times', () => {
  const q = (last) => sla(`Elm Support SLA: a reply within 30 minutes for 90% of messages. Reply times in minutes: 5, 12, 30, 8, 9, 14, 22, 31, 6, ${last}. Met?`);
  assert.equal(q(10).compliant, true); assert.equal(q(45).compliant, false); assert.match(q(45).lead, /8 of 10/);
  const s = sla('The queue promises 99% of jobs finished within 10 seconds. Metrics show 98.4% finished within 10s.'); assert.equal(s.compliant, false); assert.equal(s.uptime_pct, null);
});
test('repeat breaches are counted inside the window only', () => {
  const q = (h) => sla(`Customer may terminate if the vendor breaches the 99.9% monthly uptime SLA in any 3 months within a rolling 6-month window. History: ${h}. Triggered?`);
  assert.match(q('Jan 99.8%, Feb 99.95%, Mar 99.7%, Apr 99.99%, May 99.92%, Jun 99.85%').lead, /^TRIGGERED: yes, 3 months/);
  assert.match(q('Jan 99.8%, Feb 99.95%, Mar 99.7%, Apr 99.99%, May 99.92%, Jun 99.91%, Jul 99.93%, Aug 99.5%').lead, /^NOT TRIGGERED/);
});
test('a next-day cutoff is compared in one time zone', () => {
  const q = (at) => sla(`Payouts must be paid by T+1 17:00 UTC for transactions captured before 22:00 UTC on day T. Batch captured at 2026-11-10 20:00 UTC was settled on 2026-11-11 ${at}. Compliant?`);
  assert.equal(q('11:30 EST (UTC-5)').compliant, true); assert.equal(q('12:30 EST (UTC-5)').compliant, false);
});
test('unit prices keep their currency and quantity', async () => {
  const a = await po('A PO authorizes 40 units at R$ 20; the invoice bills 40 units at R$ 23. Discrepancy?');
  assert.equal(a.currency, 'BRL'); assert.equal(a.verified, false); assert.match(a.answer, /a difference of BRL 120/);
  assert.equal((await po('A PO authorizes 40 units at € 20; the invoice bills 40 units at € 20. OK?')).verified, true);
});
test('an overrun allowance, a percentage fee and a unit authority are applied', async () => {
  const over = (v) => po(`Validate PO-CX-9: PO Amount = EUR ${v}, Approved Annual Budget = EUR 100,000; Permissible Overrun = 5% max.`);
  assert.equal((await over('104,000')).verified, true); assert.equal((await over('106,000')).verified, false);
  const fee = (p) => po(`PO-F7. AUD 1000 plus a ${p}% handling fee. Earlier approval was for 1000. No new approval is needed only if additions are strictly under 8%. Can it be released?`);
  assert.equal((await fee(8)).verified, false); assert.equal((await fee(8)).amount, 1080); assert.equal((await fee(7)).verified, true);
  const unit = (p) => po(`PO-U3. The signed total is 4 cases of GBP ${p}. The budget is 900. Line authority is 200 per case inclusive. Can it be released?`);
  assert.equal((await unit(200)).verified, true); assert.equal((await unit(210)).verified, false);
});
test('an order export is added up from its lines', async () => {
  const q = (ext, sub, total) => `Validate order TS-PO-11 at $${total}. HEADER,TS-PO-11,"Pump Co",V-1,CC-1,sub=${sub},freight=20.00,total=${total} LINE_NO,SKU,DESCRIPTION,QTY,UNIT_PRICE,STATED_EXT 1,SKU-1,"Valve",3,100.00,300.00 2,SKU-2,"Hose, long",2,50.00,${ext} APPROVAL,"Approved","Director",A-1,limit=1000.00 BUDGET,CC-1,cap=900.00,prior_encumbrances=300.00`;
  const good = await po(q('100.00', '400.00', '420.00')); assert.equal(good.verified, true); assert.match(good.answer, /stated total: USD 180/);
  const bad = await po(q('80.00', '380.00', '400.00')); assert.equal(bad.verified, false); assert.equal(bad.status, 'arithmetic_error'); assert.match(bad.answer, /Recomputed from the lines, the total is USD 420/);
});

test('minutes down in several regions are counted by the stated rule', async () => {
  const { quorumMinutes, probeResult } = await import('../src/statedcheck.js'); const q = (g) => `It was checked each minute for 24 hours from three regions. In 90 minutes only one region failed, and in 23 minutes two or more failed. A minute is down only if at least two regions fail. The goal is at least ${g}%.`, a = quorumMinutes(q(99));
  assert.equal(a.uptime_pct, 98.4028); assert.equal(a.met, false); assert.match(a.answer, /14\.4 minutes/); assert.equal(quorumMinutes(q(98)).met, true); assert.equal(quorumMinutes('It was checked each minute for 24 hours.'), null);
  assert.equal(probeResult('GET /health -> HTTP 502 Bad Gateway').healthy, false); assert.equal(probeResult('GET /health -> HTTP 200').healthy, true); assert.equal(probeResult('GET /health -> HTTP 404').healthy, null); assert.equal(probeResult('What does a 502 mean?'), null);
});
test('an order export with semicolons is checked line by line, with its limit and budget', async () => {
  const { orderSheet } = await import('../src/ordersheet.js'); const q = (cap, x = '100.00') => `PO_HDR;ORD-1;Acme;S1;PRJ;sub=300.00;ship=20.00;hndl=5.00;tot=325.00 LN;SKU;ITEM;QTY;RATE;STATED_EXT 1;AB-1;Steel, Bolt;2;50.00;${x} 2;AB-2;Nut;4;50.00;200.00 MATRIX;Approved;Buyer;SIG-1;cap=${cap} BUDGET;PRJ;alloc=1000.00;encumbered=400.00`;
  const good = orderSheet(q('500.00')); assert.equal(good.ok, true, good.say); const over = orderSheet(q('300.00')); assert.equal(over.ok, false); assert.equal(over.status, 'approval_missing'); assert.match(over.say, /USD 25 over the approver's USD 300 limit.*Passed:/); assert.equal(orderSheet(q('500.00', '110.00')).status, 'arithmetic_error');
});
test('alternating probes and a GraphQL reply with errors are judged from the words', () => {
  const say = (question) => answerStated({ question }, 'history')?.answer;
  assert.match(say('Every second health probe returns 500 and the others return 200. Is the service up, down or degraded?'), /^Degraded/); assert.match(say('A GraphQL endpoint returned HTTP 200 with a non-null data entry and an errors entry. Is it healthy?'), /^Degraded, not healthy/); assert.match(say('GraphQL returned 200 with data: null and errors set. Is it healthy?'), /^Unhealthy/);
});

test('a reply that comes after the monitor timeout is a failed check, and one inside it passes', async () => {
  const { slowReply, answerStated } = await import('../src/statedcheck.js');
  const a = slowReply('A status check shows TCP connection succeeds, TLS handshake succeeds, but the HTTP response takes 28 seconds and then returns 200. The monitor timeout is 10 seconds. How should availability be classified?');
  assert.equal(a.up, false); assert.equal(a.latency_ms, 28000); assert.match(a.answer, /^UNAVAILABLE FOR THIS CHECK \(a timeout failure\): the monitor stops waiting at 10 s/); assert.match(a.answer, /TCP and TLS succeeding shows the host is reachable/);
  const b = slowReply('Health check timeout is 30 seconds; the API responds in 800 ms with 200. Is it available?'); assert.equal(b.up, true); assert.equal(b.latency_ms, 800);
  assert.equal(slowReply('With a timeout of 3000 ms, a response took 4.5 s. How do we count that check?').up, false);
  assert.equal(slowReply('What timeout should I set for an uptime monitor?'), null); assert.equal(slowReply('Is https://github.com up? Timeout 10 seconds, it took 28 seconds.'), null);
  assert.equal(answerStated({ question: 'Our probe has a 5 s timeout. The endpoint answered 200 after 12 seconds. Up or down?' }, 'record').is_up, false);
});

test('probe counts for one run are worked out, never replaced by a live probe', async () => {
  const { probeCounts, answerStated } = await import('../src/statedcheck.js');
  const a = probeCounts('Our monitor probed api.acme.io 288 times yesterday and 5 probes failed. What was the uptime, and did it meet a 99% target?');
  assert.equal(a.uptime_pct, 98.2639); assert.equal(a.met, false); assert.match(a.answer, /^UPTIME 98\.2639%, THE 99% TARGET IS MISSED/); assert.match(a.answer, /at most 2 failed/);
  const b = probeCounts('A monitor checked https://shop.example.org every minute for 24 hours: 1,440 checks, of which 1,431 returned HTTP 200 and 9 timed out. What was the availability, and does it meet 99.5%?');
  assert.equal(b.uptime_pct, 99.375); assert.equal(b.met, false); assert.match(b.answer, /about 9 minutes/);
  const c = probeCounts('Pingdom sent 8,640 pings to the checkout API last month; 8,636 succeeded. Is that above the 99.9% SLO?');
  assert.equal(c.uptime_pct, 99.9537); assert.equal(c.met, true);
  const d = probeCounts('Synthetic check ran 720 requests, 4 returned 503 and 2 timed out. Uptime?');
  assert.equal(d.uptime_pct, 99.1667); assert.equal(d.met, null);
  const e = probeCounts('Out of 500 health checks 12 errored. Did we keep the 98% availability commitment?');
  assert.equal(e.uptime_pct, 97.6); assert.equal(e.met, false);
  assert.equal(answerStated({ question: 'We probed https://shop.example.org 300 times and 3 failed; target 99%.' }, 'record').compliant, true);
  // not counts of probes: nothing is worked out
  assert.equal(probeCounts('Is https://api.github.com up right now? Check it 3 times.'), null);
  assert.equal(probeCounts('Was AWS us-east-1 reporting an incident on 3 March 2026 at 14:00?'), null);
  assert.equal(probeCounts('How many checks does a monitor need to prove 99.9% uptime?'), null);
});

test('a reply body that reports trouble is not called healthy on its status code', async () => {
  const { capturedBody, bodyState } = await import('../src/statedcheck.js');
  const a = capturedBody('The health endpoint returned HTTP 200 in 4.2 seconds with body {"status":"ok","db":"degraded"}. Our latency threshold is 2 seconds. Is the API healthy?');
  assert.equal(a.healthy, false); assert.match(a.answer, /^DEGRADED: the body itself reports trouble \(db is "degraded"\)/); assert.match(a.answer, /4\.2 s against a 2 s limit/);
  const b = capturedBody('Our /status endpoint answers 200 OK but the JSON body is {"healthy": false, "queue_depth": 90211}. Is the API healthy?');
  assert.equal(b.healthy, false); assert.match(b.answer, /^UNHEALTHY: the body itself reports trouble \(healthy is false\)/);
  const c = capturedBody('GET /healthz replied 200 with payload {"status":"down","checks":{"cache":{"status":"ok"},"db":{"status":"unreachable"}}}. Healthy?');
  assert.equal(c.healthy, false); assert.match(c.answer, /^UNHEALTHY/); assert.match(c.answer, /checks\.db\.status is "unreachable"/);
  const d = capturedBody('The probe returned HTTP 200 in 180 ms with body {"status":"ok","db":"ok","version":"2.1"}. Limit 500 ms. Healthy?');
  assert.equal(d.healthy, true); assert.match(d.answer, /^HEALTHY: HTTP 200/);
  assert.deepEqual(bodyState({ status: 'ok', error_rate: 0, name: 'down-detector', region: 'red-1' }), []);
});
