import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpDir } from './tmpdir.js';

process.env.MONEYOWED_DATA = tmpDir('moneyowed-provider-');
const { statuspageEvent, awsEvents, gcpEvent, azureWindow, azureRegionsIn, azureEvents, writeStatus, readStatus } = await import('../src/statusstore.js');
const { findProviders, findPlace, scopeOf, readWhen, readParam, zoneOffsetMin, recordAt, recordView, outageHistory, historyView, lengthStats, wantsProbe } = await import('../src/provider.js');

const NOW = new Date('2026-12-20T12:00:00Z');
const noLive = async () => null;
const ev = (o) => ({ impact: 'minor', scheduled: false, posts: [], services: [], regions: [], outage_windows: [], url: 'https://status.example/i', sha256: 'x', ...o });
const put = (provider, name, source, incidents, extra = {}) => writeStatus(provider, { name, source, status_page: `https://status.${provider}.test`, checked_at: '2026-12-20T11:17:00.000Z', record_from: '2026-01-01T00:00:00.000Z', incidents, ...extra });

// ---- a small record for each kind of source
put('aws', 'AWS', 'aws', [
  ev({ id: 'syd-1', title: 'Increased API Error Rates', impact: 'disruption', start: '2026-03-12T02:14:00.000Z', end: '2026-03-12T05:40:00.000Z', published_at: '2026-03-12T02:14:00.000Z', posts: [{ at: '2026-03-12T02:14:00.000Z', status: '1' }, { at: '2026-03-12T03:30:00.000Z', status: '3' }, { at: '2026-03-12T05:40:00.000Z', status: '0' }], services: ['Amazon EC2', 'Amazon RDS', 'AWS Lambda'], regions: ['ap-southeast-2'], outage_windows: [{ start: '2026-03-12T03:30:00.000Z', end: '2026-03-12T05:40:00.000Z', scope: 'Amazon EC2 (ap-southeast-2)', level: 'disruption' }] }),
  ev({ id: 'glob-1', title: 'Inaccurate Estimated Billing Data', impact: 'informational', start: '2026-07-17T08:33:00.000Z', end: '2026-07-18T13:57:00.000Z', published_at: '2026-07-17T08:33:00.000Z', services: ['Billing'], regions: ['global'] }),
  ev({ id: 'use-1', title: 'Connectivity Issues', impact: 'degradation', start: '2026-05-08T00:25:00.000Z', end: '2026-05-08T02:25:00.000Z', published_at: '2026-05-08T00:25:00.000Z', services: ['Amazon EC2'], regions: ['us-east-1'] }),
  ev({ id: 'open-1', title: 'Region Availability', impact: 'disruption', start: '2026-03-02T05:56:00.000Z', end: null, published_at: '2026-03-02T05:56:00.000Z', posts: [{ at: '2026-03-02T05:56:00.000Z', status: '3' }, { at: '2026-09-15T10:22:00.000Z', status: '3' }], services: ['Amazon EC2'], regions: ['me-south-1'], outage_windows: [{ start: '2026-03-02T05:56:00.000Z', end: null, scope: 'Amazon EC2 (me-south-1)', level: 'disruption' }], read_at: '2026-12-20T11:17:00.000Z' }),
  ev({ id: 'note-1', title: 'Network Connectivity', impact: 'informational', start: '2026-02-07T18:30:00.000Z', end: '2026-02-07T18:30:00.000Z', published_at: '2026-02-07T18:30:00.000Z', services: ['Amazon EC2'], regions: ['us-east-1'] }),
]);
put('gcp', 'Google Cloud', 'gcp', [
  ev({ id: 'mel-1', title: 'VMware Engine customers are experiencing zonal outages', impact: 'medium', status_impact: 'SERVICE_DISRUPTION', start: '2026-07-14T17:00:00.000Z', end: '2026-07-15T03:40:00.000Z', published_at: '2026-07-14T20:24:00.000Z', posts: [{ at: '2026-07-14T20:24:00.000Z', status: 'SERVICE_DISRUPTION' }, { at: '2026-07-15T03:40:00.000Z', status: 'AVAILABLE' }], services: ['VMware Engine'], regions: ['australia-southeast2', 'europe-west3'] }),
]);
put('azure', 'Microsoft Azure', 'azure', [
  ev({ id: 'VVTQ-J98', title: 'Services impacted after power/cooling issue - Australia East', impact: null, review: true, start: '2023-08-30T10:30:00.000Z', end: '2023-09-03T20:00:00.000Z', published_at: null, regions: ['Australia East'], window_readable: true }),
  ev({ id: 'NOREG', title: 'Azure Front Door connectivity', impact: null, review: true, start: '2023-08-30T22:00:00.000Z', end: '2023-08-31T03:00:00.000Z', published_at: null, regions: [], window_readable: true }),
  ev({ id: 'NOWIN', title: 'Two windows', impact: null, review: true, start: null, end: null, published_at: null, regions: ['East US'], window_readable: false }),
], { record_from: '2022-06-07T02:41:00.000Z' });
const gh = [];
for (let i = 0; i < 12; i++) {
  const s = Date.parse('2026-06-01T00:00:00Z') + i * 86400000;
  gh.push(ev({ id: `gh-${i}`, title: `Incident ${i}`, start: new Date(s).toISOString(), end: new Date(s + (i + 1) * 10 * 60000).toISOString(), published_at: new Date(s + 60000).toISOString(), services: [i % 2 ? 'Actions' : 'Pages'], outage_windows: i === 11 ? [{ start: new Date(s).toISOString(), end: new Date(s + 60 * 60000).toISOString(), scope: 'Actions', level: 'major_outage' }] : [] }));
}
gh.push(ev({ id: 'gh-open', title: 'Ongoing degradation', start: '2026-12-19T10:00:00.000Z', end: null, published_at: '2026-12-19T10:05:00.000Z', services: ['Actions'], read_at: '2026-12-20T11:17:00.000Z' }));
gh.push(ev({ id: 'gh-maint', title: 'Planned database maintenance', impact: 'maintenance', scheduled: true, start: '2026-06-03T00:00:00.000Z', end: '2026-06-03T02:00:00.000Z', published_at: '2026-05-30T00:00:00.000Z', services: ['Pages'] }));
gh.push(ev({ id: 'gh-syd', title: 'Runner delays', start: '2026-09-01T00:00:00.000Z', end: '2026-09-01T01:00:00.000Z', published_at: '2026-09-01T00:02:00.000Z', services: ['Hosted runners - Sydney'] }));
gh.push(ev({ id: 'gh-retro', title: 'Incident with GitHub Services', impact: 'none', start: null, end: null, published_at: '2026-11-17T17:10:45.000Z', retroactive: true, filed_under: '2026-11-17T16:00:00.000Z', summary: 'On November 17, 2026, between 15:58 and 16:06 UTC, a transient database failure caused elevated error rates.', posts: [{ at: '2026-11-17T17:10:45.000Z', status: 'resolved' }], services: ['Actions'] }));
put('github', 'GitHub', 'statuspage', gh, { record_from: '2025-10-01T00:00:00.000Z' });
put('vercel', 'Vercel', 'statuspage', [
  ev({ id: 'v-stale', title: 'Elevated build errors', start: '2026-08-01T00:00:00.000Z', end: null, published_at: '2026-08-01T00:03:00.000Z', services: ['Builds'], read_at: '2026-08-05T00:00:00.000Z' }),
]);

// ---- building the record from raw pages
test('a Statuspage incident keeps the time of every post and the time it was first published', () => {
  const e = statuspageEvent({ vendor: 'github', host: 'www.githubstatus.com' }, { incident: { id: 'abc', name: 'Degraded Actions', impact: 'major', created_at: '2026-10-20T10:05:00Z', started_at: '2026-10-20T09:50:00Z', resolved_at: '2026-10-20T11:00:00Z', shortlink: 'https://stspg.io/abc', components: [{ id: 'c1', name: 'Actions' }],
    incident_updates: [{ created_at: '2026-10-20T11:00:00Z', display_at: '2026-10-20T11:00:00Z', status: 'resolved' }, { created_at: '2026-10-20T10:05:00Z', display_at: '2026-10-20T09:50:00Z', status: 'investigating' }] } }, 'sha', '2026-10-21T00:00:00Z');
  assert.equal(e.start, '2026-10-20T09:50:00.000Z');
  assert.equal(e.published_at, '2026-10-20T10:05:00.000Z', 'published when it was posted, not the back-dated start');
  assert.deepEqual(e.posts.map((p) => p.status), ['investigating', 'resolved']);
  assert.equal(e.posts[0].at, '2026-10-20T10:05:00.000Z', 'the post time is when it was written');
  assert.equal(e.read_at, '2026-10-21T00:00:00.000Z');
  const m = statuspageEvent({ vendor: 'github', host: 'h' }, { id: 'm', name: 'Maintenance', scheduled_for: '2026-11-01T02:00:00Z', scheduled_until: '2026-11-01T04:00:00Z', created_at: '2026-10-25T00:00:00Z', incident_updates: [] });
  assert.equal(m.scheduled, true);
  assert.equal(m.start, '2026-11-01T02:00:00.000Z');
  assert.equal(m.end, '2026-11-01T04:00:00.000Z');
});

test('a report filed under a past date is published when it was written, and gets no made-up window', () => {
  // the provider wrote this at 17:10 and filed it under 16:00; its start field holds the time of writing
  const one = statuspageEvent({ vendor: 'github', host: 'h' }, { id: 'r1', name: 'Incident with GitHub Services', impact: 'none', created_at: '2026-12-17T16:00:00.000Z', started_at: '2026-12-17T17:10:45.037Z', resolved_at: '2026-12-17T16:00:00.000Z',
    incident_updates: [{ status: 'resolved', created_at: '2026-12-17T17:10:45.101Z', display_at: '2026-12-17T16:00:00.000Z', body: 'On December 17, 2026, between 15:58 and 16:06 UTC, a <b>transient</b> failure.' }] });
  assert.equal(one.retroactive, true);
  assert.equal(one.published_at, '2026-12-17T17:10:45.101Z', 'not visible to a replay before it was written');
  assert.equal(one.start, null);
  assert.equal(one.end, null);
  assert.equal(one.filed_under, '2026-12-17T16:00:00.000Z');
  assert.equal(one.summary, 'On December 17, 2026, between 15:58 and 16:06 UTC, a transient failure.');
  // written later with a timeline the provider itself states: the stated window is kept, the publication time is the real one
  const two = statuspageEvent({ vendor: 'github', host: 'h' }, { id: 'r2', name: 'Delays', impact: 'minor', created_at: '2026-12-17T15:58:00.000Z', started_at: '2026-12-17T17:10:45.037Z', resolved_at: '2026-12-17T16:06:00.000Z',
    incident_updates: [{ status: 'resolved', created_at: '2026-12-17T17:10:46.000Z', display_at: '2026-12-17T16:06:00.000Z', body: 'Resolved.' }, { status: 'investigating', created_at: '2026-12-17T17:10:45.000Z', display_at: '2026-12-17T15:58:00.000Z', body: 'Investigating.' }] });
  assert.equal(two.retroactive, true);
  assert.equal(two.start, '2026-12-17T15:58:00.000Z');
  assert.equal(two.end, '2026-12-17T16:06:00.000Z');
  assert.equal(two.published_at, '2026-12-17T17:10:45.000Z');
  // an incident first published already resolved was never open on the page: a report after the fact, with no length
  const blip = statuspageEvent({ vendor: 'github', host: 'h' }, { id: 'r3', name: 'Brief blip', impact: 'minor', created_at: '2026-12-17T10:00:00.000Z', started_at: '2026-12-17T10:00:40.000Z', resolved_at: '2026-12-17T10:00:00.000Z',
    incident_updates: [{ status: 'resolved', created_at: '2026-12-17T10:00:40.050Z', display_at: '2026-12-17T10:00:00.000Z', body: 'Between 8:55 and 9:42 customers saw errors.' }] });
  assert.equal(blip.retroactive, true);
  assert.equal(blip.start, null);
  // a start field later than the resolution contradicts the provider's own posts: the first post's time is used
  const odd = statuspageEvent({ vendor: 'quicknode', host: 'h' }, { id: 'r4', name: 'Stuck network', impact: 'none', created_at: '2025-11-26T18:27:36.699Z', started_at: '2025-11-26T22:00:40.000Z', resolved_at: '2025-11-26T20:00:40.000Z',
    incident_updates: [{ status: 'resolved', created_at: '2025-11-26T22:32:40.129Z', display_at: '2025-11-26T20:00:40.000Z', body: 'Resolved.' }, { status: 'investigating', created_at: '2025-11-26T18:27:36.773Z', display_at: '2025-11-26T18:27:36.773Z', body: 'Stalled.' }] });
  assert.equal(odd.retroactive, undefined);
  assert.equal(odd.start, '2025-11-26T18:27:36.773Z');
  assert.equal(odd.end, '2025-11-26T20:00:40.000Z');
  assert.equal(odd.end_posted_at, '2025-11-26T22:32:40.129Z');
});

test('a resolution written later than the time it states is known only from when it was written', async () => {
  const e = statuspageEvent({ vendor: 'mapbox', host: 'h' }, { id: 'late', name: 'API errors', impact: 'major', created_at: '2026-10-20T10:00:00Z', started_at: '2026-10-20T10:00:00Z', resolved_at: '2026-10-20T11:30:00Z', components: [{ id: 'c1', name: 'API' }],
    incident_updates: [
      { status: 'investigating', created_at: '2026-10-20T10:00:00Z', display_at: '2026-10-20T10:00:00Z', affected_components: [{ code: 'c1', name: 'API', old_status: 'operational', new_status: 'major_outage' }] },
      { status: 'resolved', created_at: '2026-10-20T12:00:00Z', display_at: '2026-10-20T11:30:00Z', affected_components: [{ code: 'c1', name: 'API', old_status: 'major_outage', new_status: 'operational' }] }] });
  assert.equal(e.end, '2026-10-20T11:30:00.000Z');
  assert.equal(e.end_posted_at, '2026-10-20T12:00:00.000Z');
  assert.equal(e.outage_windows[0].end, '2026-10-20T11:30:00.000Z');
  assert.equal(e.outage_windows[0].end_posted_at, '2026-10-20T12:00:00.000Z');
  put('mapbox', 'Mapbox', 'statuspage', [e]);
  // at 11:45 the provider had not yet written that it was over
  const mid = await recordAt({ question: 'Was Mapbox reporting an incident?', as_of: '2026-10-20 11:45 UTC' }, { now: NOW, live: noLive });
  assert.equal(mid.status, 'incident_published');
  assert.equal(mid.incidents[0].ended, null);
  assert.equal(mid.outage_marked, true);
  assert.equal(mid.is_up, false);
  const later = await recordAt({ question: 'Was Mapbox reporting an incident?', at: '2026-10-20 11:45 UTC', as_of: '2026-10-20 12:30 UTC' }, { now: NOW, live: noLive });
  assert.equal(later.status, 'no_incident_published', 'once the resolution was written, the record shows it had ended at 11:30');
  const hist = outageHistory({ question: 'How long do Mapbox incidents last?', as_of: '2026-10-20 11:45 UTC' }, { now: NOW });
  assert.equal(hist.sample.n, 0);
  assert.equal(hist.counts.still_open, 1);
});

test('a component still marked as out in an open incident counts as an outage until the provider says otherwise', async () => {
  const e = statuspageEvent({ vendor: 'buildkite', host: 'h' }, { id: 'open1', name: 'API unavailable', impact: 'critical', created_at: '2026-12-20T11:00:00Z', started_at: '2026-12-20T11:00:00Z', resolved_at: null, components: [{ id: 'c1', name: 'API' }],
    incident_updates: [{ status: 'investigating', created_at: '2026-12-20T11:00:00Z', display_at: '2026-12-20T11:00:00Z', affected_components: [{ code: 'c1', name: 'API', old_status: 'operational', new_status: 'major_outage' }] }] }, 'sha', '2026-12-20T11:17:00Z');
  assert.equal(e.end, null);
  assert.deepEqual(e.outage_windows.map((w) => [w.start, w.end]), [['2026-12-20T11:00:00.000Z', null]]);
  put('buildkite', 'Buildkite', 'statuspage', [e]);
  const a = await recordAt({ question: 'Was Buildkite reporting an incident at 2026-12-20 11:10 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.outage_marked, true);
  assert.equal(a.is_up, false);
  const live = await recordAt({ question: 'Is Buildkite reporting an incident right now?' }, { now: NOW, live: async () => ({ read_at: '2026-12-20T11:59:30.000Z', incidents: [{ ...e, read_at: '2026-12-20T11:59:30.000Z' }] }) });
  assert.equal(live.is_up, false);
  assert.match(live.answer, /marked by the provider as an outage/);
});

test('an incident the provider classes as maintenance is kept with maintenance', () => {
  const e = statuspageEvent({ vendor: 'xero', host: 'h' }, { id: 'pm', name: 'Partner Hub: planned controlled outage', impact: 'maintenance', created_at: '2026-10-20T10:00:00Z', started_at: '2026-10-20T10:00:00Z', resolved_at: '2026-10-20T11:00:00Z', incident_updates: [{ status: 'resolved', created_at: '2026-10-20T11:00:00Z', display_at: '2026-10-20T11:00:00Z' }, { status: 'identified', created_at: '2026-10-20T10:00:00Z', display_at: '2026-10-20T10:00:00Z' }] });
  assert.equal(e.scheduled, true);
  assert.equal(e.start, '2026-10-20T10:00:00.000Z');
});

test('one AWS event that touches many services is one event', () => {
  const log = [{ timestamp: 1773281640, message: 'a' }, { timestamp: 1773294000, message: 'b' }];
  const arn = 'arn:aws:health:ap-southeast-2::event/MULTIPLE_SERVICES/X/X_1';
  const event = { arn, summary: '[RESOLVED] Increased API Error Rates', status: '3', event_log: log,
    impacted_services: { 'ec2-ap-southeast-2': { service_name: 'Amazon EC2', max: '3' }, 'rds-ap-southeast-2': { service_name: 'Amazon RDS', max: '2' } },
    impacted_service_status_changes: [{ service: 'ec2-ap-southeast-2', timestamp: 1773281640, current_status: '3' }, { service: 'ec2-ap-southeast-2', timestamp: 1773294000, current_status: '0' }] };
  const out = awsEvents({ vendor: 'aws' }, { 'ec2-ap-southeast-2': [event], 'rds-ap-southeast-2': [event], 'iam': [{ arn: 'arn:aws:health:global::event/IAM/Y/Y_1', summary: 'Delays', status: '1', event_log: [{ timestamp: 1773300000 }] }] }, 'sha', '2026-03-13T00:00:00Z');
  assert.equal(out.length, 2);
  const e = out.find((x) => x.id === arn);
  assert.deepEqual(e.services.sort(), ['Amazon EC2', 'Amazon RDS']);
  assert.deepEqual(e.regions, ['ap-southeast-2']);
  assert.equal(e.title, 'Increased API Error Rates', 'the closing mark added later is not part of the title');
  assert.equal(e.impact, 'disruption');
  assert.equal(e.posts.length, 2);
  assert.equal(e.outage_windows.length, 1);
  assert.equal(e.end, '2026-03-12T05:40:00.000Z', 'a closed event ends at its last post');
  assert.equal(e.read_at, undefined);
  const open = out.find((x) => x.id !== arn);
  assert.deepEqual(open.regions, ['global']);
  assert.equal(open.end, null, 'an event AWS has not closed has no end: its last post is not the finish');
  assert.equal(open.read_at, '2026-03-13T00:00:00.000Z');
  // closed without the title mark, when AWS has set every service back to normal
  const quiet = awsEvents({ vendor: 'aws' }, { 's3-us-east-1': [{ arn: 'arn:aws:health:us-east-1::event/S3/Z/Z_1', summary: 'Elevated errors', status: '2', event_log: [{ timestamp: 1773281640 }, { timestamp: 1773285240 }],
    impacted_service_status_changes: [{ service: 's3-us-east-1', timestamp: 1773281640, current_status: '2' }, { service: 's3-us-east-1', timestamp: 1773285240, current_status: '0' }] }] });
  assert.equal(quiet[0].end, '2026-03-12T03:14:00.000Z');
  const stillBad = awsEvents({ vendor: 'aws' }, { 's3-us-east-1': [{ arn: 'arn:aws:health:us-east-1::event/S3/W/W_1', summary: 'Elevated errors', status: '2', event_log: [{ timestamp: 1773281640 }, { timestamp: 1773285240 }],
    impacted_service_status_changes: [{ service: 's3-us-east-1', timestamp: 1773281640, current_status: '2' }] }] });
  assert.equal(stillBad[0].end, null);
  const down = awsEvents({ vendor: 'aws' }, { 'ec2-me-south-1': [{ arn: 'arn:aws:health:me-south-1::event/EC2/V/V_1', summary: 'Region Availability', status: '3', event_log: [{ timestamp: 1773281640 }, { timestamp: 1773285240 }],
    impacted_services: { 'ec2-me-south-1': { service_name: 'Amazon EC2', max: '3' } },
    impacted_service_status_changes: [{ service: 'ec2-me-south-1', timestamp: 1773281640, current_status: '3' }] }] });
  assert.equal(down[0].end, null);
  assert.deepEqual(down[0].outage_windows.map((w) => w.end), [null], 'a disruption AWS has not ended stays open past its last post');
});

test('a Google Cloud incident keeps when it was first published, which can be after it began', () => {
  const e = gcpEvent({ vendor: 'gcp' }, { id: 'g1', begin: '2026-07-14T17:00:00+00:00', end: '2026-07-15T03:40:00+00:00', created: '2026-07-14T20:24:00+00:00', external_desc: 'Zonal outages\nmore', severity: 'medium', status_impact: 'SERVICE_DISRUPTION',
    updates: [{ when: '2026-07-15T03:40:00+00:00', status: 'AVAILABLE' }, { when: '2026-07-14T20:24:00+00:00', status: 'SERVICE_DISRUPTION' }], affected_products: [{ title: 'VMware Engine' }], previously_affected_locations: [{ id: 'australia-southeast2' }], uri: 'incidents/g1' });
  assert.equal(e.published_at, '2026-07-14T20:24:00.000Z');
  assert.equal(e.title, 'Zonal outages');
  assert.deepEqual(e.regions, ['australia-southeast2']);
  assert.equal(e.outage_windows.length, 0, 'a disruption is not an outage');
});

test('Azure review windows are read in every shape the reviews use, and never guessed', () => {
  const w = (t) => { const x = azureWindow(t); return x ? [x.start.toISOString(), x.end.toISOString()] : null; };
  assert.deepEqual(w('Between 16:30 UTC on 18 Aug 2022 and 02:22 UTC on 19 Aug 2022, a platform issue'), ['2022-08-18T16:30:00.000Z', '2022-08-19T02:22:00.000Z']);
  assert.deepEqual(w('in the Australia East region, between 00:55 UTC and 06:28 UTC on 12 July 2024. All'), ['2024-07-12T00:55:00.000Z', '2024-07-12T06:28:00.000Z']);
  assert.deepEqual(w('Between 08:00 UTC and until 13:20 UTC on 29 July 2022, customers'), ['2022-07-29T08:00:00.000Z', '2022-07-29T13:20:00.000Z']);
  assert.deepEqual(w('Between 14:47 and 16:25 EDT on 27 September 2024, a platform issue'), ['2024-09-27T18:47:00.000Z', '2024-09-27T20:25:00.000Z']);
  assert.deepEqual(w('Between 11:04 and 14:13 EST on 08 December 2025, customers'), ['2025-12-08T16:04:00.000Z', '2025-12-08T19:13:00.000Z']);
  assert.deepEqual(w('Between 16:50 CST on 08 December 2025 and 02:00 CST on 09 December 2025 (China Standard Time) customers'), ['2025-12-08T08:50:00.000Z', '2025-12-08T18:00:00.000Z']);
  assert.equal(w('Between 08:00 and 21:30 CST on 5 September 2024, customers in some regions'), null, 'CST with no country named is not guessed');
  assert.deepEqual(w('Starting at approximately 10:30 UTC on 30 August 2023, customers may have had issues. Although most recovered by 22:40 UTC on 30 August 2023, full mitigation was not until 20:00 UTC on 3 September 2023 – as some'), ['2023-08-30T10:30:00.000Z', '2023-09-03T20:00:00.000Z']);
  assert.equal(w('Starting at approximately 10:30 UTC on 30 August 2023, customers may have had issues.'), null, 'a start with no end is not a window');
  assert.equal(w('Customers had problems for several hours.'), null);
});

test('Azure regions are read from the review text without confusing East US with East US 2', () => {
  assert.deepEqual(azureRegionsIn('one Availability Zone of the East US 2 region'), ['East US 2']);
  assert.deepEqual(azureRegionsIn('services in our East US region and Australia East'), ['Australia East', 'East US']);
  assert.deepEqual(azureRegionsIn('Australia Central 2 only'), ['Australia Central 2']);
  const html = '<h1>Azure status history</h1>\n<p>Post Incident Review (PIR) – Storage – East US</p><p>Tracking ID: AB1-CDE</p><p>What happened?</p><p>Between 13:37 and 16:52 UTC on 18 March, and again between 23:20 UTC on 18 March and 00:30 UTC on 19 March, 2025, an issue in our East US region.</p><p>What went wrong and why?</p>';
  const [e] = azureEvents({ vendor: 'azure' }, [{ html, sha256: 's' }]);
  assert.equal(e.start, null, 'two separate windows are not merged into one long one');
  assert.equal(e.window_readable, false);
  assert.equal(e.published_at, null);
});

test('the store is written and read back', () => {
  assert.equal(readStatus('aws').incidents.length, 5);
  assert.equal(readStatus('nobody'), null);
});

// ---- reading the question
test('providers are found by name, and ordinary words are not mistaken for providers', () => {
  assert.deepEqual(findProviders('Was AWS down?'), ['aws']);
  assert.deepEqual(findProviders('Was Amazon Web Services down in Sydney?'), ['aws']);
  assert.deepEqual(findProviders('Is Google Cloud Platform ok'), ['gcp']);
  assert.deepEqual(findProviders('Microsoft Azure Australia East'), ['azure']);
  assert.deepEqual(findProviders('Jira Service Management outage'), ['jira-service-management']);
  assert.deepEqual(findProviders('Did Atlassian have an incident?').sort(), ['bitbucket', 'confluence', 'jira', 'jira-service-management']);
  assert.deepEqual(findProviders('Akamai Connected Cloud'), ['linode']);
  assert.deepEqual(findProviders('Akamai edge delivery'), ['akamai']);
  assert.deepEqual(findProviders('a sanity check of the system'), []);
  assert.deepEqual(findProviders('', 'sanity'), ['sanity']);
  assert.deepEqual(findProviders('anything', 'Google Cloud'), ['gcp']);
  assert.deepEqual(findProviders('Was Yotpo down and was Bazaarvoice down?').sort(), ['bazaarvoice', 'yotpo']);
  assert.deepEqual(findProviders('Was Telstra down?'), []);
});

test('a city becomes each cloud\'s own region code, and "Sydney time" is a clock, not a place', () => {
  assert.deepEqual(findPlace('AWS in Sydney').aws, ['ap-southeast-2']);
  assert.deepEqual(findPlace('Google Cloud Melbourne').gcp, ['australia-southeast2']);
  assert.deepEqual(findPlace('Azure Sydney').azure, ['Australia East']);
  assert.equal(findPlace('ap-southeast-2 status').implies, 'aws');
  assert.equal(findPlace('australia-southeast1').implies, 'gcp');
  assert.equal(findPlace('in Australia East').label, 'Australia East');
  assert.deepEqual(findPlace('AWS in Australia').aws, ['ap-southeast-2', 'ap-southeast-4']);
  assert.equal(findPlace('Was GitHub down at 9am Sydney time on 2026-05-05?'), null);
  assert.equal(findPlace('Was GitHub down?'), null);
  assert.equal(findPlace('whatever', 'Frankfurt').aws[0], 'eu-central-1');
});

test('an incident is named for a region, global, somewhere else, or silent about region', () => {
  const syd = findPlace('Sydney');
  assert.equal(scopeOf('aws', { regions: ['ap-southeast-2'] }, syd), 'named');
  assert.equal(scopeOf('aws', { regions: ['global'] }, syd), 'global');
  assert.equal(scopeOf('aws', { regions: ['us-east-1'] }, syd), 'other');
  assert.equal(scopeOf('gcp', { regions: ['global', 'us-west1'] }, syd), 'global');
  assert.equal(scopeOf('gcp', { regions: ['australia-southeast1'] }, syd), 'named');
  assert.equal(scopeOf('azure', { regions: ['Australia East', 'East US'] }, syd), 'named');
  assert.equal(scopeOf('azure', { regions: [] }, syd), 'unstated');
  assert.equal(scopeOf('azure', { regions: ['West Europe'] }, syd), 'other');
  assert.equal(scopeOf('statuspage', { services: ['Hosted runners - Sydney'], title: 'x' }, syd), 'named');
  assert.equal(scopeOf('statuspage', { services: ['SYD1'], title: 'x' }, syd), 'named');
  assert.equal(scopeOf('statuspage', { services: ['FRA1'], title: 'x' }, syd), 'other');
  assert.equal(scopeOf('statuspage', { services: ['Actions'], title: 'Delays' }, syd), 'unstated');
  assert.equal(scopeOf('aws', { regions: ['us-east-1'] }, null), 'any');
});

test('times are read in the zone given, with Sydney daylight saving on the right side of each change', () => {
  const at = (t) => { const w = readWhen(t, { now: NOW }); return [w.kind, w.start.toISOString(), w.end.toISOString()]; };
  assert.deepEqual(at('on 2026-03-12T03:00:00Z'), ['instant', '2026-03-12T03:00:00.000Z', '2026-03-12T03:00:00.000Z']);
  assert.deepEqual(at('12 March 2026 at 3:15 pm AEDT'), ['instant', '2026-03-12T04:15:00.000Z', '2026-03-12T04:15:00.000Z']);
  assert.deepEqual(at('at 03:00 UTC on 12 March 2026'), ['instant', '2026-03-12T03:00:00.000Z', '2026-03-12T03:00:00.000Z']);
  assert.deepEqual(at('March 12, 2026 15:15 AEST'), ['instant', '2026-03-12T05:15:00.000Z', '2026-03-12T05:15:00.000Z']);
  assert.deepEqual(at('2026-03-12 14:00 +11:00'), ['instant', '2026-03-12T03:00:00.000Z', '2026-03-12T03:00:00.000Z']);
  // daylight saving in Sydney starts Sunday 4 October 2026 and ends Sunday 5 April 2026
  assert.deepEqual(at('3 October 2026 at 10:00 Sydney time')[1], '2026-10-03T00:00:00.000Z');
  assert.deepEqual(at('5 October 2026 at 10:00 Sydney time')[1], '2026-10-04T23:00:00.000Z');
  assert.deepEqual(at('4 April 2026 at 10:00 Sydney time')[1], '2026-04-03T23:00:00.000Z');
  assert.deepEqual(at('6 April 2026 at 10:00 Sydney time')[1], '2026-04-06T00:00:00.000Z');
  assert.deepEqual(at('10 January 2026 at 10:00 Brisbane time')[1], '2026-01-10T00:00:00.000Z', 'Brisbane has no daylight saving');
  assert.equal(zoneOffsetMin('Australia/Sydney', Date.parse('2026-01-15T00:00:00Z')), 660);
  assert.equal(zoneOffsetMin('Australia/Sydney', Date.parse('2026-07-15T00:00:00Z')), 600);
  assert.deepEqual(at('on 2026-03-12'), ['day', '2026-03-12T00:00:00.000Z', '2026-03-13T00:00:00.000Z']);
  assert.deepEqual(at('on 12 March 2026 Sydney time'), ['day', '2026-03-11T13:00:00.000Z', '2026-03-12T13:00:00.000Z']);
  assert.deepEqual(at('in March 2026'), ['month', '2026-03-01T00:00:00.000Z', '2026-04-01T00:00:00.000Z']);
  assert.deepEqual(at('between 2026-03-01 and 2026-03-03'), ['span', '2026-03-01T00:00:00.000Z', '2026-03-04T00:00:00.000Z']);
  assert.deepEqual(at('in the last 24 hours'), ['span', '2026-12-19T12:00:00.000Z', '2026-12-20T12:00:00.000Z']);
  assert.equal(readWhen('Is it down right now?', { now: NOW }).kind, 'now');
  assert.equal(readWhen('Was AWS Sydney down on 2026-03-12 at 03:00?', { now: NOW }).assumed_utc, true, 'a region is not a time zone');
  assert.equal(readWhen('on 03/04/2026', { now: NOW }).kind, 'unclear');
  assert.deepEqual(at('on 25/04/2026')[1], '2026-04-25T00:00:00.000Z');
  assert.equal(readWhen('on 31 February 2026', { now: NOW }).kind, 'unclear');
});

// ---- the record at a time
test('an incident the provider published for that region at that time is reported, with whose claim it is', async () => {
  const a = await recordAt({ question: 'Was AWS itself reporting an incident in Sydney on 12 March 2026 at 04:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'incident_published');
  assert.equal(a.incident_reported, true);
  assert.equal(a.region_named, true);
  assert.equal(a.outage_marked, true);
  assert.equal(a.is_up, false);
  assert.equal(a.incident_count, 1);
  assert.match(a.answer, /AWS published 1 incident for Sydney \(ap-southeast-2\) covering 12 Mar 2026 04:00 UTC/);
  assert.match(a.answer, /own published record, not an independent measurement/);
  assert.match(a.answer, /not, by itself, evidence that it caused/);
  assert.equal(a.incidents[0].state, 'open at that time');
  const v = recordView(a);
  for (const k of ['is_up', 'url', 'status_code', 'latency_ms', 'error', 'answer', 'status', 'incident_reported', 'record']) assert.ok(k in v, k);
});

test('before the provider marked an outage the incident is reported but the service is not called down', async () => {
  const a = await recordAt({ question: 'AWS ap-southeast-2 at 2026-03-12 02:30 UTC' }, { now: NOW, live: noLive });
  assert.equal(a.incident_reported, true);
  assert.equal(a.outage_marked, false);
  assert.equal(a.is_up, null);
});

test('no published incident is never turned into "the service was up"', async () => {
  const a = await recordAt({ question: 'Was AWS reporting an incident in ap-southeast-2 on 2026-04-01 at 00:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'no_incident_published');
  assert.equal(a.incident_reported, false);
  assert.equal(a.is_up, null);
  assert.match(a.answer, /No published incident is not proof the service worked for every customer/);
  assert.match(a.answer, /record held runs from 1 Jan 2026 00:00 UTC to 20 Dec 2026 11:17 UTC/);
});

test('a global incident is reported apart and never as an incident in the region asked', async () => {
  const a = await recordAt({ question: 'Was AWS reporting an incident in Sydney on 17 July 2026 at 10:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'global_incident_published');
  assert.equal(a.region_named, false);
  assert.match(a.answer, /published no incident naming Sydney .* but 1 global incident not tied to any region was open/);
});

test('an incident in another region does not count', async () => {
  const a = await recordAt({ question: 'Was AWS reporting an incident in Sydney on 8 May 2026 at 01:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'no_incident_published');
  const b = await recordAt({ question: 'Was AWS reporting an incident on 8 May 2026 at 01:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'incident_published');
  assert.equal(b.region_named, null);
});

test('a time outside the record, or a region the cloud does not have, is "not known"', async () => {
  const a = await recordAt({ question: 'Was AWS down in Sydney on 3 June 2025?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'outside_record');
  assert.equal(a.incident_reported, null);
  assert.match(a.answer, /^Not known/);
  const b = await recordAt({ question: 'Was AWS down in Canberra on 2026-05-05?' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'region_not_recognised');
  const c = await recordAt({ question: 'Was Telstra down on 2026-05-05?' }, { now: NOW, live: noLive });
  assert.equal(c.status, 'provider_not_named');
  const d = await recordAt({ question: 'Was AWS down on 03/04/2026?' }, { now: NOW, live: noLive });
  assert.equal(d.status, 'time_not_clear');
  const e = await recordAt({ question: 'Was AWS down?', at: '2026-12-25 00:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(e.status, 'after_last_read');
});

test('a replay uses only what had been published by the cut-off', async () => {
  // Google first published this incident at 20:24, three hours after it began
  const before = await recordAt({ question: 'Was Google Cloud reporting an incident in Melbourne?', as_of: '2026-07-14 20:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(before.status, 'no_incident_published', 'not yet published at 20:00');
  const during = await recordAt({ question: 'Was Google Cloud reporting an incident in Melbourne?', as_of: '2026-07-14 21:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(during.status, 'incident_published');
  assert.equal(during.incidents[0].ended, null, 'the end came later and is not shown');
  assert.equal(during.incidents[0].state, 'open at the cut-off');
  assert.match(during.answer, /Only what Google Cloud had published by 14 Jul 2026 21:00 UTC is used/);
  assert.doesNotMatch(during.answer, /15 Jul 2026 03:40/);
  const after = await recordAt({ question: 'Was Google Cloud reporting an incident in Melbourne?', at: '2026-07-14 21:00 UTC', as_of: '2026-07-16 00:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(after.incidents[0].ended, '2026-07-15T03:40:00.000Z');
  const wrong = await recordAt({ question: 'Google Cloud Melbourne', at: '2026-07-14 22:00 UTC', as_of: '2026-07-14 21:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(wrong.status, 'time_after_cut_off');
});

test('an Azure review has no publication time, so a replay leaves it out and says so', async () => {
  const open = await recordAt({ question: 'Did Azure have an incident in Australia East on 31 August 2023 at 9am Sydney time?' }, { now: NOW, live: noLive });
  assert.equal(open.status, 'incident_published');
  assert.match(open.answer, /covering 30 Aug 2023 23:00 UTC/);
  assert.match(open.answer, /The time was given in Sydney time \(read as UTC\+10\)/);
  assert.match(open.answer, /1 more incident at that time names no region and is not counted for Australia East/);
  assert.match(open.answer, /1 Azure review in the record has no machine-readable time window/);
  const cut = await recordAt({ question: 'Azure Australia East', at: '2023-08-31 00:00 UTC', as_of: '2023-08-31 06:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(cut.status, 'no_incident_published');
  assert.match(cut.answer, /reviews that Azure published after the event are left out/);
});

test('scheduled maintenance is kept apart from incidents', async () => {
  const a = await recordAt({ question: 'Was GitHub reporting an incident on 2026-06-03 at 00:15 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.incident_count, 1);
  assert.equal(a.incidents[0].title, 'Incident 2');
  assert.equal(a.other.maintenance, 1);
  assert.match(a.answer, /1 maintenance window overlapped and is kept apart/);
});

test('a question about now reads the provider\'s page live, and falls back to the last read when it cannot', async () => {
  // the live read can be up to a minute old: the answer speaks for the moment the page was read
  const readAt = '2026-12-20T11:59:20.000Z';
  const liveIncident = ev({ id: 'live-1', title: 'Live problem', impact: 'major', start: '2026-12-20T11:50:00.000Z', end: null, published_at: '2026-12-20T11:52:00.000Z', services: ['API'], read_at: readAt });
  const a = await recordAt({ question: 'Is GitHub reporting an incident right now?' }, { now: NOW, live: async () => ({ read_at: readAt, incidents: [liveIncident] }) });
  assert.equal(a.status, 'incident_published');
  assert.equal(a.incidents[0].title, 'Live problem');
  assert.equal(a.record.checked_at, readAt);
  assert.match(a.answer, /covering now \(GitHub's status page read 20 Dec 2026 11:59 UTC\)/);
  const quiet = await recordAt({ question: 'Is GitHub reporting an incident right now?' }, { now: NOW, live: async () => ({ read_at: readAt, incidents: [] }) });
  assert.equal(quiet.status, 'no_incident_published');
  assert.equal(quiet.is_up, null);
  const b = await recordAt({ question: 'Is GitHub reporting an incident right now?' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'incident_published');
  assert.equal(b.incidents[0].title, 'Ongoing degradation');
  assert.match(b.answer, /the last read of GitHub's status page \(20 Dec 2026 11:17 UTC\)/);
});

test('an event the provider has not closed is shown as still open, with no end made up', async () => {
  const a = await recordAt({ question: 'Was AWS reporting an incident in Bahrain on 10 October 2026?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'incident_published');
  assert.equal(a.incidents[0].ended, null);
  assert.equal(a.incidents[0].state, 'still open when last read (20 Dec 2026 11:17 UTC)');
  assert.equal(a.is_up, false);
  assert.match(a.answer, /from 2 Mar 2026 05:56 UTC, still open when last read \(20 Dec 2026 11:17 UTC\)/);
  assert.doesNotMatch(a.answer, /15 Sep 2026/);
  const h = outageHistory({ question: 'How long do AWS outages in Bahrain last?' }, { now: NOW });
  assert.equal(h.status, 'no_incidents_in_scope');
  assert.equal(h.counts.still_open, 1);
});

test('an incident open when last read, asked about a later time, is "not known", never "no incident"', async () => {
  const a = await recordAt({ question: 'Was Vercel reporting an incident on 2026-10-10 at 00:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'open_incident_not_confirmed');
  assert.equal(a.incident_reported, null);
  assert.equal(a.is_up, null);
  assert.match(a.answer, /^Not known: Vercel had an incident open from 1 Aug 2026 00:00 UTC \("Elevated build errors"\) that was still open when its page was last read \(5 Aug 2026 00:00 UTC\)/);
  const b = await recordAt({ question: 'Was Vercel reporting an incident on 2026-08-03 at 00:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'incident_published');
  const c = await recordAt({ question: 'Was Vercel reporting an incident on 2026-07-03 at 00:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(c.status, 'no_incident_published');
});

test('an incident the provider\'s page stopped listing, with no end given, is not carried as open', async () => {
  put('mailgun', 'Mailgun', 'statuspage', [
    ev({ id: 'm-gone', title: 'Status page maintenance', impact: 'none', start: '2026-09-01T00:00:00.000Z', end: null, published_at: '2026-09-01T00:00:00.000Z', services: ['Dashboard'], read_at: '2026-09-01T01:00:00.000Z', gone_by: '2026-09-01T02:00:00.000Z' }),
  ]);
  const seen = await recordAt({ question: 'Was Mailgun reporting an incident at 2026-09-01 00:30 UTC?' }, { now: NOW, live: noLive });
  assert.equal(seen.status, 'incident_published');
  assert.match(seen.incidents[0].state, /open when last read \(1 Sep 2026 01:00 UTC\); the provider's page no longer listed it by 1 Sep 2026 02:00 UTC and gave no end time/);
  const gap = await recordAt({ question: 'Was Mailgun reporting an incident at 2026-09-01 01:30 UTC?' }, { now: NOW, live: noLive });
  assert.equal(gap.status, 'open_incident_not_confirmed', 'between the last sight of it and the first read without it');
  const after = await recordAt({ question: 'Was Mailgun reporting an incident at 2026-09-01 03:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(after.status, 'no_incident_published');
  const replay = await recordAt({ question: 'Was Mailgun reporting an incident?', as_of: '2026-09-03 00:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(replay.status, 'no_incident_published', 'a replay does not carry it as open either');
  const replayEarly = await recordAt({ question: 'Was Mailgun reporting an incident?', as_of: '2026-09-01 00:45 UTC' }, { now: NOW, live: noLive });
  assert.equal(replayEarly.status, 'incident_published');
  const h = outageHistory({ question: 'How long do Mailgun incidents last?' }, { now: NOW });
  assert.equal(h.counts.no_longer_listed_without_an_end, 1);
  assert.equal(h.counts.still_open, 0);
});

test('a replay never carries an incident as open past the last time it was seen open', async () => {
  // Vercel's incident was last seen open on 5 Aug; a cut-off in October cannot say it was still open
  const a = await recordAt({ question: 'Was Vercel reporting an incident?', as_of: '2026-10-10 00:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'open_incident_not_confirmed');
  const b = await recordAt({ question: 'Was Vercel reporting an incident?', as_of: '2026-08-03 00:00 UTC' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'incident_published');
  assert.equal(b.incidents[0].state, 'open at the cut-off');
});

test('a read a few minutes before the time asked still counts; much later is "not known"', async () => {
  const a = await recordAt({ question: 'Was GitHub reporting an incident at 2026-12-20 11:20 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'incident_published');
  assert.equal(a.incidents[0].title, 'Ongoing degradation');
  const b = await recordAt({ question: 'Was GitHub reporting an incident at 2026-12-20 11:40 UTC?' }, { now: NOW, live: noLive });
  assert.equal(b.status, 'after_last_read');
});

test('a report posted after the fact is shown with the provider\'s own words and never placed in time', async () => {
  const a = await recordAt({ question: 'Was GitHub reporting an incident on 17 November 2026 at 16:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.status, 'report_posted_after_the_fact');
  assert.equal(a.incident_reported, null);
  assert.equal(a.is_up, null);
  assert.equal(a.reports.length, 1);
  assert.match(a.answer, /GitHub had no incident open on its status page at 17 Nov 2026 16:00 UTC, but it posted 1 report after the fact near that time: "Incident with GitHub Services", filed under 17 Nov 2026 16:00 UTC and posted 17 Nov 2026 17:10 UTC/);
  assert.match(a.answer, /GitHub's text: "On November 17, 2026, between 15:58 and 16:06 UTC/);
  assert.match(a.answer, /not placed in time here and no status is guessed/);
  assert.equal(recordView(a).reports[0].posted, '2026-11-17T17:10:45.000Z');
  // a replay before the report was written knows nothing of it
  const before = await recordAt({ question: 'Was GitHub reporting an incident?', as_of: '2026-11-17 16:30 UTC' }, { now: NOW, live: noLive });
  assert.equal(before.status, 'no_incident_published');
  assert.equal(before.reports, undefined);
  const far = await recordAt({ question: 'Was GitHub reporting an incident on 10 November 2026 at 16:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(far.status, 'no_incident_published');
  const h = outageHistory({ question: 'How long do GitHub incidents usually last?' }, { now: NOW });
  assert.equal(h.sample.n, 13);
  assert.equal(h.counts.posted_with_no_length, 1);
});

test('two providers in one question are each answered', async () => {
  const a = await recordAt({ question: 'Were AWS or Google Cloud reporting an incident in Melbourne on 14 July 2026 at 21:00 UTC?' }, { now: NOW, live: noLive });
  assert.equal(a.providers.length, 2);
  assert.equal(a.status, 'incident_published');
  assert.equal(a.incident_reported, true);
  assert.match(a.answer, /AWS published no incident for Melbourne/);
  assert.match(a.answer, /Google Cloud published 1 incident for Melbourne/);
});

// ---- how long past incidents lasted
test('the median is the usual one, the other percentiles are nearest-rank, and a 90th percentile needs ten incidents', () => {
  const mk = (mins) => mins.map((m, i) => ({ title: `e${i}`, start: '2026-01-01T00:00:00.000Z', end: new Date(Date.parse('2026-01-01T00:00:00Z') + m * 60000).toISOString(), url: 'u' }));
  const s = lengthStats(mk([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]));
  assert.equal(s.n, 10);
  assert.equal(s.median_minutes, 55); // even count: the mean of the two middle values, 50 and 60
  assert.equal(lengthStats(mk([10, 20, 30])).median_minutes, 20);
  assert.equal(s.p90_minutes, 90);
  assert.equal(s.longest_minutes, 100);
  assert.equal(s.ran_past.over_1_hour.count, 4);
  assert.equal(s.ran_past.over_1_hour.share_pct, 40);
  const few = lengthStats(mk([10, 5000, 30]));
  assert.equal(few.p90_minutes, null);
  assert.equal(few.median_minutes, 30);
  assert.equal(few.ran_past.over_24_hours.count, 1);
  assert.equal(lengthStats(mk([0, 0.5])).n, 0, 'a notice with no length is not a length of zero');
  assert.equal(lengthStats([]).n, 0);
});

test('outage history counts closed incidents, leaves out open ones and maintenance, and says what it is', () => {
  const a = outageHistory({ question: 'How long do GitHub incidents usually last?' }, { now: NOW });
  assert.equal(a.status, 'history');
  assert.equal(a.sample.n, 13);
  assert.equal(a.sample.median_minutes, 60);
  assert.equal(a.sample.longest_minutes, 120);
  assert.equal(a.counts.still_open, 1);
  assert.match(a.answer, /GitHub published 13 closed incidents between 1 Oct 2025 and 20 Dec 2026/);
  assert.match(a.answer, /historical frequency, not a forecast/);
  assert.match(a.answer, /1 incident was still open at the end of the window and is not in the figures/);
  assert.match(a.answer, /Length is measured from the start time the provider states to the time it marked the incident resolved/);
  const v = historyView(a);
  for (const k of ['healthy', 'url', 'status_code', 'latency_ms', 'content_type', 'answer', 'incidents_counted', 'median_minutes', 'p90_minutes', 'ran_past', 'window', 'record']) assert.ok(k in v, k);
  assert.equal(v.healthy, null);
});

test('one product can be counted on its own', () => {
  const a = outageHistory({ question: 'How long do GitHub incidents last?', component: 'Actions' }, { now: NOW });
  assert.equal(a.sample.n, 6);
  assert.match(a.answer, /6 closed Actions incidents/);
});

test('a region\'s figures use only incidents that name it; global and other regions are never borrowed', () => {
  const syd = outageHistory({ question: 'How long have AWS outages in Sydney lasted in the past?' }, { now: NOW });
  assert.equal(syd.status, 'history');
  assert.equal(syd.sample.n, 1);
  assert.equal(syd.sample.median_minutes, 206);
  assert.equal(syd.counts.global_not_tied_to_a_region, 1);
  assert.match(syd.answer, /1 global incident not tied to any region is kept apart/);
  const mel = outageHistory({ question: 'How long have AWS outages in Melbourne lasted?' }, { now: NOW });
  assert.equal(mel.status, 'no_incidents_in_scope');
  assert.equal(mel.sample.n, 0);
  assert.match(mel.answer, /AWS published no closed incident for Melbourne \(ap-southeast-4\)/);
  assert.match(mel.answer, /For reference only, across everything AWS published in the same window: 3 incidents/);
  assert.match(mel.answer, /Other regions or services are not evidence about this one/);
  const all = outageHistory({ question: 'How long do AWS incidents last?' }, { now: NOW });
  assert.equal(all.sample.n, 3);
  assert.equal(all.counts.posted_with_no_length, 1);
  assert.equal(all.counts.still_open, 1);
  assert.match(all.answer, /Length is measured from AWS's first post on the event to its last post/);
  const run = outageHistory({ question: 'How long did GitHub incidents in Sydney last?' }, { now: NOW });
  assert.equal(run.sample.n, 1);
  assert.equal(run.counts.region_not_stated, 12);
});

test('a replay of outage history counts only incidents published and closed by the cut-off', () => {
  const a = outageHistory({ question: 'How long did GitHub incidents last?', as_of: '2026-06-06 00:00 UTC' }, { now: NOW });
  assert.equal(a.sample.n, 5);
  assert.equal(a.sample.longest_minutes, 50);
  assert.match(a.answer, /only incidents that GitHub had published and closed by 6 Jun 2026 00:00 UTC are counted/);
  const az = outageHistory({ question: 'How long do Azure incidents in Australia East last?', as_of: '2024-01-01' }, { now: NOW });
  assert.equal(az.status, 'no_incidents_in_scope');
  assert.match(az.answer, /left out of a cut-off answer because the record does not show when/);
  const azNow = outageHistory({ question: 'How long do Azure incidents in Australia East last?' }, { now: NOW });
  assert.equal(azNow.sample.n, 1);
  assert.equal(azNow.sample.longest_minutes, 6330);
  assert.equal(azNow.counts.without_time_window, 1);
  assert.equal(azNow.counts.region_not_stated, 1);
});

test('a provider that is not held gets no figure', () => {
  const a = outageHistory({ question: 'How long do Optus outages last?' }, { now: NOW });
  assert.equal(a.status, 'provider_not_named');
  assert.equal(a.sample.n, 0);
  assert.match(a.answer, /No figure is guessed/);
});

// ---- which path a request takes
test('a request for a live check of an address is probed; a provider\'s record, a past time, a replay or its history is not', () => {
  const probe = (q, kind = 'record') => wantsProbe(q, kind, { now: NOW });
  // live checks: the shapes the network sends for these two intents
  assert.equal(probe({ question: 'Is https://api.github.com up?' }), true);
  assert.equal(probe({ question: 'Is https://api.github.com/zen up right now?', url: 'https://api.github.com/zen' }), true);
  assert.equal(probe({ url: 'https://www.google.com' }), true, 'an address alone');
  assert.equal(probe({ question: 'Is example.com up?' }), true);
  assert.equal(probe({ question: 'Is github.com up right now?' }), true, 'a bare host of a held provider is still an address to check');
  assert.equal(probe({ question: 'Check www.who.int and cdn.osprey.example' }), true);
  assert.equal(probe({ question: 'Is https://example.com up today?' }), true);
  assert.equal(probe({ question: 'Is https://app.example.com/login up?', at: '2026-12-20T12:03:00Z' }), true, 'a time that is now is still a live check');
  assert.equal(probe({ question: 'Is https://example.com up?', provider: 'GitHub', region: 'us-east-1' }), true, 'extra fields do not stop a plain live check');
  assert.equal(probe({ question: 'Was https://example.org down on 20 Oct 2026?' }), true, 'no record is held for an unknown address, so it is checked now and says so');
  assert.equal(probe({ question: 'Is https://example.com up?', as_of: '2026-01-01', at: 'last week' }), true, 'stray fields cannot send an unknown address to the record');
  assert.equal(probe({ question: 'Is https://api.github.com/zen up?', as_of: '2026-12-20T12:00:00Z', at: 'now' }), true, 'a cut-off that is now is not a replay');
  assert.equal(probe({ question: 'Is https://api.github.com/zen up?', as_of: '2026-10-01' }), false, 'a replay for a held provider\'s address');
  // the provider's own record
  assert.equal(probe({ question: 'Is GitHub reporting an incident?' }), false, 'no address at all');
  assert.equal(probe({ question: 'Was GitHub (https://www.githubstatus.com) reporting an incident on 20 Oct 2026?' }), false);
  assert.equal(probe({ question: 'Was https://api.github.com down on 20 Oct 2026?' }), false, 'a past time for a held provider\'s address');
  assert.equal(probe({ question: 'Is GitHub (https://www.githubstatus.com) reporting an incident right now?' }), false);
  assert.equal(probe({ question: 'Is Vercel Node.js runtime having an incident?' }), false, 'Node.js is not a host');
  assert.equal(probe({ question: 'AWS status', provider: 'aws' }), false);
  assert.equal(probe({ question: 'Was AWS reporting an incident in ap-southeast-2 on 12 March 2026 at 03:00 UTC?' }), false);
  // API health
  assert.equal(probe({ question: 'Check health of https://api.example.com/v1' }, 'history'), true);
  assert.equal(probe({ url: 'https://httpbin.org/status/503' }, 'history'), true);
  assert.equal(probe({ question: 'How long does https://httpbin.org/delay/3 take to respond?' }, 'history'), true, 'not a held provider: a live check');
  assert.equal(probe({ question: 'How long do outages at https://api.github.com usually last?' }, 'history'), false);
  assert.equal(probe({ question: 'How long do GitHub incidents last?' }, 'history'), false);
  assert.equal(probe({ question: 'Is https://api.github.com/status healthy?' }, 'history'), true);
  // odd shapes
  assert.equal(probe({ question: 'Is 8.8.8.8 up?' }), true, 'an IP address is an address');
  assert.equal(probe({ question: 'Is GitHub up?', url: 'N/A' }), false, 'a stand-in value is not an address');
  assert.equal(probe({ question: 'Is https://api.github.com up?', at: 'N/A', as_of: 'none' }), true, 'stand-in values are empty fields');
  assert.equal(probe({ question: 'Is https://api.github.com up?', at: 'as soon as possible' }), true, 'a time field that is not a time leaves the question to say when');
  assert.equal(probe({ question: 'Was https://api.github.com down in the last 7 days?' }), false, 'a stretch of days that ends now is the past');
  assert.equal(probe({ question: 'Was https://api.github.com down 3 hours ago?' }), false);
  assert.equal(probe({ question: 'Was https://api.github.com down on 12 March?' }), false, 'a date with no year is still a past date');
});

// ---- odd questions
test('a time is read in the forms people write it, and one that cannot be read is never taken for now', () => {
  const r = (t) => readWhen(t, { now: NOW });
  assert.equal(r('Was AWS down on 12 March?').label, '12 Mar 2026 (UTC day) (no year was given; read as 2026)');
  assert.equal(r('Was AWS down on March 12 at 9am Sydney time?').start.toISOString(), '2026-03-11T22:00:00.000Z');
  assert.equal(r('Was AWS down on 28 December?').assumed_year, 2025, 'a date still to come this year is read as last year');
  assert.equal(r('In 2025, was AWS down on 12 March?').start.toISOString(), '2025-03-12T00:00:00.000Z');
  assert.equal(r('In 2025, was AWS down on 12 March?').assumed_year, undefined, 'the year is written in the question');
  assert.equal(r('on 29 February').start.toISOString(), '2024-02-29T00:00:00.000Z');
  assert.equal(r('between 1 March and 5 March 2026').start.toISOString(), '2026-03-01T00:00:00.000Z');
  assert.equal(r('between 1 March and 5 March 2026').end.toISOString(), '2026-03-06T00:00:00.000Z');
  assert.equal(r('am 12.03.2026 um 14:00 UTC').start.toISOString(), '2026-03-12T14:00:00.000Z');
  assert.equal(r('2026/03/12').kind, 'day');
  assert.equal(r('12-03-2026').kind, 'unclear', 'day/month or month/day');
  assert.equal(r('13-03-2026').start.toISOString(), '2026-03-13T00:00:00.000Z');
  assert.equal(r('in 2025').end.toISOString(), '2026-01-01T00:00:00.000Z');
  assert.equal(r('last month').label, 'November 2026');
  assert.equal(r('last week').start.toISOString(), '2026-12-13T12:00:00.000Z');
  assert.equal(r('3 hours ago').start.toISOString(), '2026-12-20T09:00:00.000Z');
  assert.equal(r('2 days ago').start.toISOString(), '2026-12-18T00:00:00.000Z');
  assert.equal(r('yesterday at 3pm Sydney time').start.toISOString(), '2026-12-19T04:00:00.000Z');
  assert.equal(r('yesterday').label, '19 Dec 2026 (UTC day)');
  assert.equal(r('today at 02:00 UTC').start.toISOString(), '2026-12-20T02:00:00.000Z');
  for (const t of ['le 12 mars 2026', 'last night', 'on Monday', 'two weeks ago', 'recently', 'at 03:00 UTC', 'at 2030 hrs', 'this morning']) assert.equal(r(t).kind, 'unclear', t);
  for (const t of ['Is GitHub up?', 'Route 53 may be down', 'Windows Server 2022 on Azure', 'it may be down', 'Was S3 down 5 times?']) assert.equal(r(t).kind, 'now', t);
  // a time in its own field
  const f = (t) => readParam(t, { now: NOW });
  assert.equal(f('1773284400').start.toISOString(), '2026-03-12T03:00:00.000Z', 'seconds since 1970');
  assert.equal(f('2026-03-12 14:00 +11:00').start.toISOString(), '2026-03-12T03:00:00.000Z');
  for (const t of ['now', 'right now', 'current', 'latest']) assert.equal(f(t).kind, 'now', t);
  for (const t of ['garbage time', 'soon', 'whenever']) assert.equal(f(t).kind, 'unclear', t);
});

test('a time field that is not a time is refused, and a stand-in value is an empty field', async () => {
  const ask = (q) => recordAt(q, { now: NOW, live: noLive });
  const asked = 'Was AWS reporting an incident in Sydney on 12 March 2026 at 03:00 UTC?';
  assert.equal((await ask({ question: 'Was AWS reporting an incident in Sydney?', at: 'garbage time' })).status, 'time_not_clear');
  assert.equal((await ask({ question: asked, as_of: 'whenever' })).status, 'time_not_clear');
  const a = await ask({ question: asked, at: 'N/A', as_of: 'none', region: 'n/a', provider: 'unknown' });
  assert.equal(a.status, 'incident_published');
  assert.equal(a.as_of, null);
  assert.equal(a.region, 'Sydney');
  assert.equal((await ask({ question: 'status', provider: 'AWS', region: 'Sydney', at: '1773284400' })).status, 'incident_published');
  const b = await ask({ question: 'Was AWS reporting an incident in Sydney on 12 March?' });
  assert.equal(b.status, 'incident_published');
  assert.match(b.answer, /No year was given, so the most recent such date \(2026\) was used\./);
  assert.equal((await ask({ question: 'Was AWS reporting an incident in Sydney last night?' })).status, 'time_not_clear');
  assert.equal(outageHistory({ question: 'How long do GitHub incidents last?', since: 'garbage' }, { now: NOW }).status, 'time_not_clear');
  const h = outageHistory({ question: 'How long do GitHub incidents last?', since: 'N/A', component: 'none', as_of: '-' }, { now: NOW });
  assert.equal(h.status, 'history');
  assert.equal(h.scope.service, null);
  assert.equal(h.as_of, null);
});

test('a cut-off that is now, or still to come, is not a replay', async () => {
  const ask = (q) => recordAt(q, { now: NOW, live: noLive });
  const a = await ask({ question: 'Is AWS reporting an incident in Sydney?', as_of: '2026-12-20T12:00:00Z' });
  assert.equal(a.as_of, null);
  assert.equal(a.status, 'no_incident_published');
  assert.match(a.answer, /the last read of AWS's status page/);
  const b = await ask({ question: 'Is AWS reporting an incident in Sydney?', as_of: '2026-12-20' });
  assert.equal(b.as_of, null, 'today is now');
  assert.equal(b.status, 'no_incident_published');
  const c = await ask({ question: 'Was AWS reporting an incident in Sydney on 12 March 2026 at 03:00 UTC?', as_of: '2030-01-01' });
  assert.equal(c.as_of, null);
  assert.equal(c.status, 'incident_published');
  assert.doesNotMatch(c.answer, /Only what AWS had published/);
  const d = await ask({ question: 'Is AWS reporting an incident in Sydney?', as_of: '2030-01-01' });
  assert.equal(d.status, 'after_last_read', 'a time still to come is not known');
  const h = outageHistory({ question: 'How long do GitHub incidents last?', as_of: '2026-12-20' }, { now: NOW });
  assert.equal(h.as_of, null);
  assert.equal(h.window.to, '2026-12-20T11:17:00.000Z', 'the window ends at the last read, never after it');
});

test('every provider named is answered or named as not answered, and one with an incident leads', async () => {
  const ask = (q) => recordAt(q, { now: NOW, live: noLive });
  const a = await ask({ question: 'Were AWS or Google Cloud reporting an incident in Melbourne on 14 July 2026 at 21:00 UTC?' });
  assert.match(a.answer, /^Google Cloud published 1 incident for Melbourne/);
  const b = await ask({ question: 'Did AWS, Google Cloud, Azure, GitHub, Vercel, Twilio, Xero and Yotpo report incidents on 14 July 2026?' });
  assert.equal(b.providers.length, 6);
  assert.deepEqual(b.not_answered, ['Yotpo', 'Xero']);
  assert.match(b.answer, /Not answered here: Yotpo, Xero\. Ask about them in a separate question\./);
  const h = outageHistory({ question: 'How long do AWS, Google Cloud, Azure, GitHub, Vercel, Twilio, Xero and Yotpo incidents last?' }, { now: NOW });
  assert.deepEqual(h.not_answered, ['Yotpo', 'Xero']);
});

test('a cloud region code also finds its city on another provider\'s page, but never another cloud\'s line', () => {
  const syd = findPlace('Was Snowflake reporting an incident in ap-southeast-2?');
  assert.equal(scopeOf('statuspage', ev({ services: ['AWS - Asia Pacific (Sydney)'] }), syd), 'named');
  assert.equal(scopeOf('statuspage', ev({ title: 'Elevated errors for clusters in AWS ap-southeast-2' }), syd), 'named');
  assert.equal(scopeOf('statuspage', ev({ services: ['Hosted runners - Sydney'] }), syd), 'named');
  assert.equal(scopeOf('statuspage', ev({ services: ['Azure - Australia East (New South Wales)'] }), syd), 'other');
  assert.equal(scopeOf('statuspage', ev({ services: ['GCP - Sydney'] }), syd), 'other', 'the same city on another cloud');
  assert.equal(scopeOf('statuspage', ev({ services: ['AWS - US East (N. Virginia)'] }), syd), 'other');
  assert.equal(scopeOf('statuspage', ev({ services: ['Applications'] }), syd), 'unstated');
  assert.equal(scopeOf('aws', ev({ regions: ['ap-southeast-2'] }), syd), 'named');
  assert.equal(scopeOf('aws', ev({ regions: ['ap-southeast-4'] }), syd), 'other');
  const mel = findPlace('in australia-southeast2');
  assert.equal(scopeOf('statuspage', ev({ services: ['GCP - Melbourne'] }), mel), 'named');
  assert.equal(scopeOf('statuspage', ev({ services: ['AWS - Asia Pacific (Melbourne)'] }), mel), 'other');
});

test('a product written right after the provider\'s name is counted on its own; an ordinary word is not', () => {
  const all = outageHistory({ question: 'How long do GitHub incidents last?' }, { now: NOW }).sample.n;
  const a = outageHistory({ question: 'How long does GitHub Actions usually stay down?' }, { now: NOW });
  assert.equal(a.scope.service, 'Actions');
  assert.equal(a.sample.n, 6);
  assert.match(a.answer, /6 closed Actions incidents/);
  assert.equal(outageHistory({ question: 'How long do GitHub actions take to recover?' }, { now: NOW }).sample.n, all, 'not spelled as the product');
  assert.equal(outageHistory({ question: 'How long do Pages incidents at GitHub last?' }, { now: NOW }).sample.n, all, 'not written after the provider');
  assert.equal(outageHistory({ question: 'How long do GitHub incidents last?', component: 'Action' }, { now: NOW }).status, 'no_incidents_in_scope', 'a product is matched as a whole word');
});

