import test from 'node:test';
import assert from 'node:assert/strict';
import { answerTriage, facts, stated, around, weigh, records, readNvd, readKev, readOrg } from '../src/triage.js';
import { httpFact } from '../src/httpfacts.js';

const R = { 'CVE-2024-0001': [9.8, 0.02], 'CVE-2024-0002': [7.5, 0.97], 'CVE-2024-0003': [5.4, 0.001], 'CVE-2021-44228': [10, 0.9999] };
const fetchRecords = async (ids) => { const out = new Map(), miss = []; for (const i of ids) { if (R[i]) out.set(i, { id: i, state: 'published', cvss: R[i][0], version: '3.1', by: 'NVD', text: 'A flaw.', epss: R[i][1], epssRead: true }); else miss.push({ id: i, why: 'no such record' }); } return { out, miss }; };
const fetchKev = async () => ({ day: '2026-12-29', of: { 'CVE-2024-0002': { added: '2024-02-01', due: '2024-02-22', ransom: true, name: 'Acme Gateway' }, 'CVE-2021-44228': { added: '2021-12-10', due: '2021-12-24', ransom: true, name: 'Apache Log4j2' } } });
const ask = (question, cve_id) => answerTriage({ question, cve_id }, { fetchRecords, fetchKev, now: new Date('2026-12-29T20:00:00Z') });

test('known exploitation goes before a higher CVSS', async () => { const a = await ask('Prioritise CVE-2024-0001, CVE-2024-0002 and CVE-2024-0003'); assert.deepEqual(a.order, ['CVE-2024-0002', 'CVE-2024-0001', 'CVE-2024-0003']); assert.match(a.answer, /CVE-2024-0002 goes before CVE-2024-0001 although its CVSS is lower/); assert.equal(a.cvss_base_score, 7.5); });
test('an order by CVSS alone is given when asked for', async () => { assert.deepEqual((await ask('Rank by CVSS: CVE-2024-0002, CVE-2024-0001')).order, ['CVE-2024-0001', 'CVE-2024-0002']); });
test('what each system is moves it, whether named before or after the CVE', async () => {
  const a = around('We have CVE-2024-0001 on an internal build server and CVE-2024-0003 on a public web shop. Which first?', ['CVE-2024-0001', 'CVE-2024-0003']).own; assert.match(a.get('CVE-2024-0001'), /internal/); assert.doesNotMatch(a.get('CVE-2024-0001'), /public/);
  const b = around('Our payment gateway has CVE-2024-0001, the internal wiki has CVE-2024-0003.', ['CVE-2024-0001', 'CVE-2024-0003']).own; assert.match(b.get('CVE-2024-0001'), /payment/); assert.match(b.get('CVE-2024-0003'), /internal wiki/); assert.doesNotMatch(b.get('CVE-2024-0003'), /payment/);
});
test('findings without a CVE are ranked on their own figures, with their own labels', async () => {
  const a = await ask('Triage: A) SQL injection in public checkout API, CVSS 8.6, internet-facing; B) Outdated jQuery on internal admin page, CVSS 6.1, internal only; C) RCE in build server, CVSS 9.8, air-gapped, no known exploit; D) Auth bypass on VPN gateway, CVSS 7.5, actively exploited. What is the fix order?');
  assert.deepEqual(a.order.map((x) => x[0]), ['D', 'A', 'B', 'C']); assert.match(a.answer, /no public record was looked up/); assert.equal(a.cve_id, null);
  assert.deepEqual(stated('Findings: Exposed Redis (critical, 9.8, internet-facing), TLS 1.0 enabled (medium, 5.3, internal)').map((x) => x.cvss), [9.8, 5.3]);
});
test('no severity is invented', async () => {
  const none = await ask('Rank these 12 findings on an internet-facing payments service.'); assert.equal(none.status, 'findings_missing'); assert.equal(none.cvss_base_score, null);
  const a = await ask('Prioritise CVE-2099-9999 and CVE-2024-0001'); assert.match(a.answer, /Not ranked: CVE-2099-9999 \(no such record\)/); assert.equal((await ask('Triage CVE-2099-9999')).status, 'not_found');
  await assert.rejects(answerTriage({ question: 'Triage CVE-2024-0001' }, { fetchKev, fetchRecords: async (ids) => ({ out: new Map(), miss: ids.map((id) => ({ id, why: 'not readable now' })) }) }));
  assert.match((await answerTriage({ question: 'Triage CVE-2024-0001' }, { fetchRecords, fetchKev: async () => { throw new Error('down'); } })).answer, /exploitation is not confirmed/);
});
test('names, limits, a wrong score in the question, and the rule itself', async () => {
  assert.equal((await ask('How urgent is Log4Shell?')).cve_id, 'CVE-2021-44228'); assert.match((await ask('We can only patch one: CVE-2024-0001, CVE-2024-0002')).answer, /If only 1 can be done now: CVE-2024-0002\./);
  assert.match((await ask('An auditor says CVE-2024-0001 scores 7.0. Is it right?')).answer, /CVSS 9\.8 critical \(NVD\), not the 7 in the question/); assert.equal((await ask('Should a KEV entry with CVSS 7.5 be patched before a 9.8 with no known exploit?')).status, 'explained');
});
test('facts are read with their negations', () => { const f = facts('not in KEV, internal only, no public exploit, EPSS 12%'); assert.deepEqual([f.used, f.exposed, f.poc, f.epss], [false, false, false, 0.12]); assert.equal(facts('actively exploited, internet-facing').used, true); assert.ok(weigh({ used: true, cvss: 7 }) > weigh({ cvss: 10, epss: 0.05 })); });
test('the published records are read: NVD primary score, KEV, CVE record', () => {
  const r = readNvd({ id: 'X', descriptions: [{ lang: 'en', value: 'd' }], metrics: { cvssMetricV31: [{ source: 'v@x', type: 'Secondary', cvssData: { baseScore: 9.4, version: '3.1' } }, { source: 'nvd@nist.gov', type: 'Primary', cvssData: { baseScore: 7.5, version: '3.1' } }] } }); assert.deepEqual([r.cvss, r.by, r.other.cvss], [7.5, 'NVD', 9.4]);
  assert.equal(readKev({ dateReleased: '2026-12-29T1', vulnerabilities: [{ cveID: 'A', dateAdded: 'd', dueDate: 'e', knownRansomwareCampaignUse: 'Known', vendorProject: 'V', product: 'P' }] }).of.A.ransom, true); assert.equal(readOrg({ cveMetadata: { cveId: 'Z', state: 'REJECTED' }, containers: {} }).state, 'rejected');
});
test('health-check questions with no address are answered from how probes work', () => { assert.match(httpFact('What is the difference between a liveness and a readiness probe?'), /restarted/); assert.match(httpFact('If /health returns 200 but the body says {"status":"degraded"}, is the API healthy?'), /^Not healthy/); assert.match(httpFact('Should a health check follow a 301 redirect?'), /^Follow/); assert.equal(httpFact('Is GitHub healthy?'), null); });
test('flaws described only by their figures are still told apart', async () => {
  assert.deepEqual((await ask('Which matters more, vuln with CVSS 9.8 and EPSS 0.2% or vuln with CVSS 7.8 and EPSS 92%?')).order, ['the CVSS 7.8 flaw', 'the CVSS 9.8 flaw']);
  const a = await ask('Finding A has CVSS 9.8 on an isolated test host. Finding B has CVSS 7.2 with active exploitation on the customer portal. Finding C has CVSS 8.1 with a public PoC on an internal HR system. Prioritise.'); assert.deepEqual(a.order, ['Finding B: on the customer portal', 'Finding C: on an internal HR system', 'Finding A: on an isolated test host']);
});
test('when NVD does not answer, the kept NVD record is used, then the CVE record under its own name', async () => {
  const json = async (u) => { if (/epss/.test(u)) return { data: [] }; if (/CVE-2030-1111/.test(u)) return { cveMetadata: { cveId: 'CVE-2030-1111', state: 'PUBLISHED' }, containers: { cna: { metrics: [{ cvssV3_1: { baseScore: 9.4, version: '3.1' } }] } } }; throw new Error('HTTP 404'); };
  const { out, miss } = await records(['CVE-2030-1111', 'CVE-2030-2222'], { ask: async () => { throw new Error('HTTP 429'); }, json }); assert.deepEqual([out.get('CVE-2030-1111').cvss, out.get('CVE-2030-1111').by], [9.4, 'the CVE record']); assert.deepEqual(miss, [{ id: 'CVE-2030-2222', why: 'no such record' }]);
});
