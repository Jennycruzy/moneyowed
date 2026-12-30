import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRegister, loadRegister, linksFor, verifyNotice, answerLinks, linksView, organisationIn, noticeIn, norm } from '../src/links.js';
import { slim } from '../scripts/links-austender.js';

const c = (cn, buyer, supplier, abn, value, published, extra = {}) => ({ cn, buyer, buyer_abn: null, supplier, supplier_abn: abn, value_aud: value, published, start: '2026-11-01T13:00:00Z', end: '2027-06-30T14:00:00Z', desc: 'Services', tag: 'contract', ...extra });
const reg = buildRegister([
  c('CN4000001', 'Department of Home Affairs', 'UNISYS AUSTRALIA PTY LIMITED', '59000319237', 80000000, '2026-12-02T01:00:00Z'),
  c('CN4000002', 'Department of Home Affairs', 'Unisys Australia Pty Ltd', '59000319237', 500000, '2026-12-05T01:00:00Z'),
  c('CN4000003', 'Department of Home Affairs', 'TELSTRA LIMITED', '64086174781', 1200000.5, '2026-11-10T01:00:00Z'),
  c('CN4000004', 'Department of Defence', 'TELSTRA LIMITED', '64086174781', 13000000, '2026-12-10T01:00:00Z'),
  c('CN4000005', 'Department of Defence', 'Australian Postal Corporation', '28864970579', 3900000, '2026-11-20T01:00:00Z', { amended: true, first_value_aud: 3000000 }),
  c('CN4000006', 'Australian Taxation Office', 'Small Co', null, 15000, '2026-12-11T01:00:00Z'),
], { months: ['2026-11', '2026-12'], pulledAt: '2026-12-24T06:00:00Z' });

test('names are compared without legal suffixes or case', () => {
  assert.equal(norm('UNISYS AUSTRALIA PTY LIMITED'), norm('Unisys Australia Pty Ltd'));
  assert.equal(noticeIn('does cn 4000001 exist'), 'CN4000001');
  assert.equal(noticeIn('CN4000001-A2'), 'CN4000001');
  assert.equal(noticeIn('PO-2231'), null);
});

test('an agency lists its suppliers by value, one row per ABN', () => {
  const l = linksFor(reg, 'Home Affairs');
  assert.equal(l.found, true);
  assert.equal(l.suppliers.contracts, 3);
  assert.equal(l.suppliers.counterparts, 2);
  assert.equal(l.suppliers.total_aud, 81700000.5);
  assert.deepEqual([l.suppliers.top[0].abn, l.suppliers.top[0].contracts, l.suppliers.top[0].total_aud], ['59000319237', 2, 80500000]);
  assert.equal(l.suppliers.top[0].largest.notice, 'CN4000001');
  assert.equal(l.suppliers.top[0].latest.notice, 'CN4000002');
  assert.match(l.suppliers.top[0].largest.source_url, /findById\/CN4000001$/);
  assert.equal(l.customers, null);
  assert.match(l.answer, /bought from 2 suppliers under 3 published contract notices worth AUD 81,700,000\.50/);
});

test('a company lists the agencies that buy from it; everyday names and ABNs resolve', () => {
  const t = linksFor(reg, 'Telstra');
  assert.equal(t.customers.counterparts, 2);
  assert.equal(t.customers.top[0].counterpart, 'Department of Defence');
  assert.equal(t.customers.total_aud, 14200000.5);
  assert.equal(linksFor(reg, 'Australia Post').customers.total_aud, 3900000);
  assert.equal(linksFor(reg, '28 864 970 579').customers.contracts, 1);
});

test('a date window and a direction narrow the answer', () => {
  const l = linksFor(reg, 'Department of Home Affairs', { since: '2026-12-01' });
  assert.equal(l.suppliers.contracts, 2);
  assert.equal(linksFor(reg, 'Telstra', { direction: 'suppliers' }).customers, null);
});

test('an organisation with no federal contract is reported as absent, not as having no suppliers', () => {
  const l = linksFor(reg, 'Woolworths');
  assert.equal(l.found, false);
  assert.match(l.answer, /says nothing about its other suppliers or customers/);
});

test('a contract notice is verified against the record', () => {
  const v = verifyNotice(reg, { po_number: 'CN4000003', vendor: 'Telstra', amount: 1200000.5 });
  assert.deepEqual([v.verified, v.status, v.amount, v.vendor, v.buyer], [true, 'published', 1200000.5, 'TELSTRA LIMITED', 'Department of Home Affairs']);
  assert.match(v.answer, /^VERIFIED: contract notice CN4000003 is published on AusTender/);
  const a = verifyNotice(reg, { po_number: 'CN4000005' });
  assert.equal(a.status, 'published_amended');
  assert.equal(a.first_value_aud, 3000000);
});

test('a wrong supplier or amount is not verified and the record is shown', () => {
  const v = verifyNotice(reg, { po_number: 'CN4000003', vendor: 'Acme' });
  assert.deepEqual([v.verified, v.status], [false, 'supplier_mismatch']);
  assert.match(v.answer, /the supplier on record is TELSTRA LIMITED, not Acme/);
  const w = verifyNotice(reg, { question: 'Does CN4000003 exist for Telstra at $42,000?', vendor: 'Telstra' });
  assert.deepEqual([w.verified, w.status, w.amount], [false, 'amount_mismatch', 1200000.5]);
});

test('an unknown notice is not found; a private order number is not guessed', () => {
  assert.deepEqual([verifyNotice(reg, { po_number: 'CN9999999' }).verified, verifyNotice(reg, { po_number: 'CN9999999' }).status], [false, 'not_found']);
  const p = verifyNotice(reg, { po_number: 'PO-2231', vendor: 'Acme' });
  assert.deepEqual([p.verified, p.status, p.amount], [null, 'not_a_contract_notice', null]);
  assert.match(p.answer, /holds no private ERP data/);
});

test('the organisation is read from a plain question', () => {
  assert.equal(organisationIn('Who supplies the Department of Home Affairs and for how much?'), 'Department of Home Affairs');
  assert.equal(organisationIn('Which agencies are customers of Telstra?'), 'Telstra');
  assert.equal(organisationIn('What is the weather?'), null);
});

test('one request is routed to a notice check or to links', async () => {
  assert.equal((await answerLinks(reg, { question: 'Is CN4000004 real?' })).kind, 'notice');
  const l = (await answerLinks(reg, { question: 'Who supplies the Department of Home Affairs?' }));
  assert.deepEqual([l.kind, l.status, l.vendor, l.amount], ['links', 'supplier_links', 'UNISYS AUSTRALIA PTY LIMITED', 80500000]);
  assert.deepEqual(Object.keys(linksView(l)).slice(0, 6), ['po_number', 'verified', 'status', 'amount', 'vendor', 'answer']);
  assert.equal((await answerLinks(reg, { po_number: 'PO-2231', vendor: 'Telstra' })).kind, 'notice');
  assert.equal((await answerLinks(reg, { organisation: 'Telstra', direction: 'customers', since: '2026-12' })).customers.contracts, 1);
  assert.equal((await answerLinks(reg, {})).status, 'details_missing');
  // a supplier question stays a supplier question when it mentions an order's state in passing
  assert.equal((await answerLinks(reg, { question: 'Who supplies the Department of Home Affairs? One order was cancelled last year.' })).kind, 'links');
  // an order question with a stated status and no figures to compare is still an order check
  const held = await answerLinks(reg, { po_number: 'PO-77', vendor: 'Telstra', question: 'ERP record: PO-77, vendor Telstra, status: on hold. Can it be released?' });
  assert.equal(held.kind, 'notice'); assert.equal(held.status, 'order_on_hold');
});

test('month files load, and an amended notice counts once at its latest value', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'links-'));
  fs.writeFileSync(path.join(dir, '2026-12.json'), JSON.stringify({ month: '2026-12', pulled_at: '2026-12-24T00:00:00Z', contracts: [
    c('CN5000001', 'Department of Defence', 'THALES AUSTRALIA', '66008642751', 35123.62, '2026-12-02T23:28:10Z'),
    c('CN5000001', 'Department of Defence', 'THALES AUSTRALIA', '66008642751', 23631.7, '2026-12-15T22:42:55Z', { tag: 'contractAmendment' }),
  ] }));
  const r = loadRegister(dir);
  assert.equal(r.count, 1);
  const v = verifyNotice(r, { po_number: 'CN5000001' });
  assert.deepEqual([v.amount, v.amended, v.first_value_aud], [23631.7, true, 35123.62]);
  fs.rmSync(dir, { recursive: true });
});

test('a raw register release is cut down to the fields a link needs', () => {
  const s = slim({ date: '2026-12-01T23:59:38Z', tag: ['contract'], parties: [
    { name: 'Hays', roles: ['supplier'], additionalIdentifiers: [{ scheme: 'AU-ABN', id: '47001407281' }] },
    { name: 'Australian Electoral Commission', roles: ['procuringEntity'] }],
  contracts: [{ id: 'CN4292429', value: { currency: 'AUD', amount: '227728.20' }, period: { startDate: '2026-11-24T13:00:00Z', endDate: '2027-06-29T14:00:00Z' }, description: 'LH - UX  Designer ' }] });
  assert.deepEqual([s.cn, s.buyer, s.supplier, s.supplier_abn, s.value_aud, s.desc], ['CN4292429', 'Australian Electoral Commission', 'Hays', '47001407281', 227728.2, 'LH - UX Designer']);
});

test('published lists add named links without values, in both directions', async () => {
  const { loadDocuments } = await import('../src/links.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  fs.writeFileSync(path.join(dir, 'aws.json'), JSON.stringify({ organisation: 'Amazon Web Services', relation: 'named by AWS as a customer in Australia', source_title: 'AWS customer stories, location Australia', source_url: 'https://aws.amazon.com/solutions/case-studies/', retrieved_at: '2026-12-24T00:00:00Z', note: 'n',
    links: [{ counterpart: 'National Australia Bank', detail: 'NAB story', published: '2025-03-17', source_url: 'https://example.org/nab' }, { counterpart: 'Atlassian', detail: 'A story', published: '2024-01-01', source_url: 'https://example.org/a' }] }));
  fs.writeFileSync(path.join(dir, 'broken.json'), '{');
  const withDocs = { ...reg, documents: loadDocuments([dir, new URL('../links', import.meta.url).pathname]) };
  const aws = linksFor(withDocs, 'AWS Sydney');
  assert.equal(aws.found, true);
  assert.equal(aws.disclosed.relies_on_it[0].count, 2);
  assert.match(aws.answer, /no contract values are published in them/);
  const nab = linksFor(withDocs, 'NAB');
  assert.deepEqual([nab.disclosed.it_relies_on[0].provider, nab.disclosed.it_relies_on[0].source_url], ['Amazon Web Services', 'https://example.org/nab']);
  assert.match(nab.answer, /National Australia Bank is named by AWS as a customer in Australia \(2025\)/);
  const port = linksFor(withDocs, 'Port of Melbourne');
  assert.equal(port.disclosed.relies_on_it[0].count, 34);
  assert.equal(port.disclosed.relies_on_it[0].list[0].page, 16);
  const dp = linksFor(withDocs, 'DP World Melbourne');
  assert.match(dp.answer, /DP World Melbourne Ltd is a tenant, licensee or user at the Port of Melbourne \(as at 2024-08-31\)/);
  assert.equal(linksFor(withDocs, 'Lidl').found, false);
  assert.equal(linksFor(reg, 'AWS Sydney').found, false);
  fs.rmSync(dir, { recursive: true });
});

test('the list pullers keep names and sources only', async () => {
  const { awsRows, auspostRows } = await import('../scripts/links-documents.js');
  const rows = awsRows([{ items: [
    { item: { additionalFields: { 'customer-name': 'National Australia Bank', headline: 'NAB &amp; Q', headlineUrl: 'https://www.youtube.com/watch?v=x&did=cr_card&trk=cr_card', sortDate: '2025-03-17', industry: 'Financial Services', contentType: 'Customer Story' } } },
    { item: { additionalFields: { 'customer-name': 'National Australia Bank', headline: 'Older', headlineUrl: 'https://aws.amazon.com/old/', sortDate: '2021-01-01' } } },
    { item: { additionalFields: { headline: 'no name', headlineUrl: 'https://aws.amazon.com/x/' } } }] }]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].detail, rows[0].stories, rows[0].published, rows[0].source_url], ['NAB & Q', 2, '2025-03-17', 'https://www.youtube.com/watch?v=x']);
  const names = auspostRows('<h2>x</h2><span>See all eCommerce partners (in alphabetical order)</span><div><p>.wms</p>\r\n<p>17TRACK</p><p>Shopify&nbsp;</p><p>17TRACK</p></div></div></div><p>Not this one.</p>');
  assert.deepEqual(names.map((n) => n.counterpart), ['.wms', '17TRACK', 'Shopify']);
});

test('months missing from the register are named, and plain wording finds the organisation', async () => {
  const { missingMonths, organisationIn } = await import('../src/links.js');
  assert.deepEqual(missingMonths(['2025-11', '2025-12', '2026-03']), ['2026-01', '2026-02']);
  assert.deepEqual(missingMonths(['2026-01', '2026-02']), []);
  assert.equal(organisationIn('Which Australian organisations use AWS?'), 'AWS');
  assert.equal(organisationIn('Who uses the Port of Melbourne?'), 'Port of Melbourne');
  assert.equal(organisationIn("Who are Australia Post's eCommerce partners?"), 'Australia Post');
  assert.equal(organisationIn('Which companies rely on Telstra?'), 'Telstra');
});

test('links between companies answer from either side, each with its quote, page and date', async () => {
  const { loadDocuments } = await import('../src/links.js');
  const held = { ...reg, documents: loadDocuments(new URL('../links', import.meta.url).pathname) };
  const co = held.documents.companies;
  for (const l of co.links) {
    assert.ok(l.buyer && l.supplier && l.what && l.publisher && l.quote.length > 20, `${l.supplier} -> ${l.buyer}`);
    assert.match(l.source_url, /^https:\/\//);
    assert.ok(l.published === null || /^20\d\d-\d\d-\d\d$/.test(l.published));
    if (l.stated_value) assert.ok(l.value_quote);
    if (l.impact) assert.ok(l.impact.event && l.impact.text && l.impact.quote);
  }
  assert.equal(new Set(co.links.map((l) => `${l.buyer}|${l.supplier}`)).size, co.links.length);
  const w = linksFor(held, 'Woolworths');
  assert.equal(w.found, true);
  assert.equal(w.suppliers, null);
  assert.equal(w.company_links.supplier_count, co.links.filter((l) => l.buyer === 'Woolworths Group').length);
  assert.deepEqual(w.company_links.customers.map((x) => x.counterpart), ['Endeavour Group']);
  assert.match(w.answer, /Inghams put the impact on itself at between AUD 10 million and AUD 20 million/);
  assert.match(w.answer, /Lindsay Australia \(transport [^)]*AUD 30 to 36 million a year expected; 2026\)/);
  assert.equal(linksFor(held, 'Woolworths', { direction: 'suppliers' }).company_links.customers.length, 0);
  // a link whose page has no date is left out of a dated question
  assert.ok(linksFor(held, 'Bunnings', { since: '2026-01-01' }).company_links.suppliers.every((x) => x.published >= '2026-01-01'));
  assert.deepEqual(linksFor(held, 'TCS').company_links.customers.map((x) => x.counterpart).sort(), ['ALDI Australia', 'Bunnings', 'Woolworths Group']);
  // the three companies added on 30 December 2026, and a name that ends where the question moves on to an incident
  assert.ok(linksFor(held, 'Westpac').company_links.suppliers.some((x) => x.counterpart === 'Snowflake'));
  assert.ok(linksFor(held, 'ANZ').company_links.suppliers.some((x) => x.counterpart === 'Salesforce'));
  assert.ok(linksFor(held, 'Aldi').company_links.suppliers.some((x) => x.counterpart === 'DoorDash'));
  assert.ok(!linksFor(held, 'New Zealand').company_links);
  assert.equal(organisationIn('Who is tied to ALDI after the security incident?'), 'ALDI');
  assert.equal(organisationIn('Who supplies Westpac following the outage?'), 'Westpac');
  assert.ok(linksFor(held, 'NAB').company_links.suppliers.some((x) => x.counterpart === 'Databricks'));
  assert.ok(linksFor(held, 'Yotpo').company_links.customers.some((x) => x.counterpart === 'David Jones'));
  // a word shared by several names is not a match
  assert.equal(linksFor(held, 'Australia').company_links, null);
  assert.equal(linksView(await answerLinks(held, { question: 'Who supplies Bunnings?' })).company_links.name, 'Bunnings');
});

test('a dependency question in other words finds the company, and an order question does not', async () => {
  const { loadDocuments } = await import('../src/links.js');
  const held = { ...reg, documents: loadDocuments(new URL('../links', import.meta.url).pathname) };
  for (const [question, name] of [['Who is exposed to the Woolworths cyber attack?', 'Woolworths Group'], ['Which companies are affected by the Woolworths outage?', 'Woolworths Group'], ['Which companies supply Woolworths?', 'Woolworths Group'], ['Map the dependencies of National Australia Bank', 'National Australia Bank'], ['Which third-party providers does Bunnings use?', 'Bunnings']]) {
    const a = await answerLinks(held, { question });
    assert.deepEqual([a.kind, a.company_links?.name], ['links', name], question);
  }
  for (const question of ['Has the invoice from supplier Microsoft been approved?', 'Is purchase order PO-7781 to vendor Linfox approved?', 'Can we pay the supplier Workday?']) assert.equal((await answerLinks(held, { question })).kind, 'notice', question);
});

test('a question naming both companies gets their link first, and a long list is summed up', async () => {
  const { loadDocuments, companyNamed } = await import('../src/links.js');
  const held = { ...reg, documents: loadDocuments(new URL('../links', import.meta.url).pathname) };
  const co = held.documents.companies;
  const k = await answerLinks(held, { question: 'Was Kmart affected by the Yotpo breach?' });
  assert.equal(k.company_links.name, 'Kmart');
  assert.match(k.answer, /^Kmart is linked to Yotpo: .*\(ABC News, 2026-12-19\)\. Kmart said customer names, email addresses/);
  const o = await answerLinks(held, { question: 'Did the Bazaarvoice hack hit Officeworks as a supplier breach?' });
  assert.match(o.answer, /^Officeworks is linked to Bazaarvoice/);
  // two companies with no link between them are not joined
  const none = await answerLinks(held, { question: 'Was Officeworks affected by the Yotpo breach?' });
  assert.match(none.answer, /^No published link between (?:Officeworks and Yotpo|Yotpo and Officeworks) is held, which does not prove there is none\./);
  assert.equal(none.company_links.name, 'Officeworks');
  // a common word is not a company unless written as a name
  assert.equal(companyNamed(co, 'Which suppliers issue government bonds?'), null);
  const y = await answerLinks(held, { question: 'Which companies were affected by the Yotpo breach?' });
  const all = co.links.filter((l) => l.supplier === 'Yotpo');
  assert.equal(y.company_links.customers.length, all.length);
  assert.match(y.answer, new RegExp(`Yotpo data breach, December 2026, ${all.filter((l) => l.impact).length} companies\\)`));
  assert.ok(y.answer.length < 2500);
  // a company that stopped using a provider is not shown as a current user
  assert.match(y.company_links.customers.find((x) => x.counterpart === 'Muscle Nation').what, /stopped using Yotpo/);
  assert.match(y.answer, /4 of them say they have stopped using it/);
  // an ended deal is left out
  assert.ok(!co.links.some((l) => l.supplier === 'Palantir'));
  for (const n of ['Coles', 'Kmart', 'Officeworks', 'CommBank']) assert.ok(linksFor(held, n).company_links.supplier_count >= 4, n);
});
