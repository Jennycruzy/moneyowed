import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFiling, readAsk, fiscalOf, namesIn } from '../src/filings.js';

const now = new Date('2026-12-29T14:32:00Z');
const E = (id, entity, tickers = '', rank = 1) => ({ _id: id, _source: { entity, tickers, rank } });
const NAMES = {
  tesla: [E('1318605', 'Tesla, Inc. (TSLA)', 'TSLA', 100), E('9', 'Tesla Exploration Ltd')], tsla: [E('1318605', 'Tesla, Inc. (TSLA)', 'TSLA', 100)],
  'bank of america': [E('838927', 'BANK OF AMERICA N.A.', '', 900), E('1085917', 'BANK OF AMERICA CORP', '', 5)], 'bank of america corp': [E('1085917', 'BANK OF AMERICA CORP', '', 5), E('70858', 'BANK OF AMERICA CORP /DE/ (BAC)', 'BAC', 99)],
  'orion trust': [E('11', 'Orion Trust LLC'), E('12', 'ORION TRUST INC')], asml: [E('937966', 'ASML HOLDING NV (ASML)', 'ASML', 5)], gamestop: [E('1326380', 'GameStop Corp. (GME)', 'GME', 5)],
};
const subs = (name, tickers, fiscalYearEnd, rows) => ({ name, tickers, fiscalYearEnd, filings: { files: [], recent: { form: rows.map((r) => r[0]), reportDate: rows.map((r) => r[1]), filingDate: rows.map((r) => r[2]), acceptanceDateTime: rows.map((r) => r[3]), items: rows.map((r) => r[4] || ''), accessionNumber: rows.map((r, i) => r[5] || `0000000000-26-00000${i}`), primaryDocument: rows.map(() => 'doc.htm') } } });
const SUBS = {
  1318605: subs('Tesla, Inc.', ['TSLA'], '1231', [['8-K', '2026-12-07', '2026-12-07', '2026-12-07T11:45:20.000Z', '8.01'], ['10-Q', '2026-09-30', '2026-10-22', '2026-10-22T00:12:41.000Z', '', 'Q3'], ['8-K', '2026-10-21', '2026-10-21', '2026-10-21T20:41:42.000Z', '2.02,9.01'], ['10-K/A', '2025-12-31', '2026-04-30', '2026-04-30T12:00:00.000Z'], ['10-K', '2025-12-31', '2026-01-29', '2026-01-29T01:55:03.000Z']]),
  70858: subs('BANK OF AMERICA CORP /DE/', ['BAC'], '1231', [['10-Q', '2026-09-30', '2026-10-30', '2026-10-30T21:04:00.000Z']]), 11: subs('Orion Trust LLC', [], '1231', []),
  937966: subs('ASML HOLDING NV', ['ASML'], '1231', [['20-F', '2025-12-31', '2026-02-25', '2026-02-25T11:06:00.000Z']]),
  1326380: subs('GameStop Corp.', ['GME'], '0131', [['10-Q', '2026-10-31', '2026-12-08', '2026-12-08T21:06:00.000Z'], ['10-Q', '2025-11-01', '2025-12-09', '2025-12-09T21:06:00.000Z']]),
};
const row = (start, end, val) => ({ start, end, val, accn: 'Q3', form: '10-Q' });
const FACTS = { RevenueFromContractWithCustomerExcludingAssessedTax: [row('2025-07-01', '2025-09-30', 28095e6), row('2026-01-01', '2026-09-30', 75000e6), row('2026-07-01', '2026-09-30', 28050e6)], GrossProfit: [row('2025-07-01', '2025-09-30', 5054e6), row('2026-01-01', '2026-09-30', 14965e6), row('2026-07-01', '2026-09-30', 5494e6)] };
FACTS.Assets = [{ end: '2024-12-31', val: 90e9, accn: 'Q3' }, { end: '2025-12-31', val: 100e9, accn: 'Q3' }, { end: '2026-09-30', val: 1.2e12, accn: 'Q3' }];
const calls = [];
const fetcher = async (u) => {
  calls.push(u); const ok = (v) => ({ ok: true, status: 200, json: async () => v }), url = new URL(u);
  if (url.searchParams.has('keysTyped')) return ok({ hits: { hits: NAMES[url.searchParams.get('keysTyped').toLowerCase()] || [] } });
  if (url.searchParams.has('q')) return ok({ hits: { total: { value: 2 }, hits: [{ _id: 'a:x.htm', _source: { adsh: 'a', form: '8-K', file_date: '2026-12-08', display_names: ['IBOC CORP  (IBOC)  (CIK 0000315709)'], ciks: ['0000315709'], items: ['1.05'] } }, { _id: 'b:y.htm', _source: { adsh: 'b', form: '8-K', file_date: '2026-12-01', display_names: ['OTHER CO (CIK 1)'], ciks: ['1'], items: ['8.01'] } }] } });
  const s = /CIK0*(\d+)\.json/.exec(u); if (s) return SUBS[s[1]] ? ok(SUBS[s[1]]) : { ok: false, status: 404 };
  const c = /CIK0*(\d+)\/us-gaap\/(\w+)\.json/.exec(u); if (c?.[1] === '1326380') return ok({ units: { USD: [{ fp: 'FY', form: '10-K', fy: 2025, end: '2026-01-31', filed: '2026-03-24' }] } });
  return c && FACTS[c[2]] ? ok({ units: { USD: FACTS[c[2]] } }) : { ok: false, status: 404 };
};
const ask = (question, more = {}) => answerFiling({ question, ...more }, { fetcher, now });

test('latest 10-Q: date, acceptance time in both zones, and the quarter\'s margin, not the nine months', async () => {
  const a = await ask('Has Tesla filed its latest 10-Q on SEC EDGAR, on what date was it accepted, and what did it disclose about margins?', { entity: 'Tesla' });
  assert.equal(a.filed, true); assert.equal(a.latest_filed_on, '2026-10-22'); assert.equal(a.accepted_at, '2026-10-22T00:12:41Z');
  assert.match(a.answer, /21 October 2026, 20:12 EDT \(00:12 UTC\)/); assert.match(a.answer, /next business day/); assert.match(a.answer, /gross margin of 19\.6% against 18\.0%/); assert.doesNotMatch(a.answer, /14\.9|75\.0/);
  assert.equal(a.filings.length, a.urls.length);
});
test('a figure that is not tagged is named as missing', async () => {
  const a = await ask('What inventory did Tesla report in its latest 10-Q?'); assert.match(a.answer, /Not tagged .*inventory/); assert.equal(a.figures, undefined);
});
test('a filing that is not listed is "no", with the latest one that is, and an amendment is not taken for it', async () => {
  const a = await ask('Has Tesla filed its 10-K for fiscal year 2026?'); assert.equal(a.filed, false); assert.equal(a.filing_count, 0); assert.match(a.answer, /^No: .*year ended 31 December 2025, filed 29 January 2026/);
});
test('a listed company is found behind shell entities of the same name', async () => { const a = await ask('Has Bank of America filed its 10-Q for Q3 2026?'); assert.equal(a.filed, true); assert.match(a.entity, /BAC/); });
test('several unlisted filers with one name: no verdict', async () => { const a = await ask('Has Orion Trust filed a 10-K?', { entity: 'Orion Trust' }); assert.equal(a.status, 'company_unclear'); assert.equal(a.filed, null); });
test('foreign filer: the 20-F is its annual report', async () => { const a = await ask('Has ASML filed its 10-K for 2025?'); assert.equal(a.form, '20-F'); assert.match(a.answer, /not 10-K/); });
test('the company\'s own name for its fiscal year is used', async () => { const a = await ask('Has GameStop filed its 10-Q for Q3 2026?'); assert.equal(a.period_end, '2026-10-31'); });
test('a cyber incident is item 1.05, for one company and across all filers', async () => {
  const one = await ask('Has Tesla disclosed a cybersecurity incident to the SEC?'); assert.equal(one.filed, false); assert.match(one.answer, /8\.01/);
  const all = await ask('Which companies disclosed a material cybersecurity incident in the last 30 days?'); assert.equal(all.filing_count, 1); assert.match(all.answer, /IBOC CORP/); assert.doesNotMatch(all.answer, /OTHER CO/);
});
test('another regulator, a future period, no company, an unknown company: said, never answered', async () => {
  const n = calls.length;
  assert.equal((await ask('Did BHP lodge its annual report with the ASX?')).status, 'other_regulator'); assert.equal((await ask('Has Tesla filed an 8-K since 1 March 2027?')).status, 'future_period'); assert.equal((await ask('is there any new filing?')).status, 'company_missing'); assert.equal(calls.length, n);
  const u = await ask('Has Zzyzx Widgets filed a 10-K?'); assert.equal(u.status, 'company_not_found'); assert.equal(u.filed, null);
});
test('SEC not answering is an error, never a "no"', async () => { await assert.rejects(answerFiling({ question: 'Has Tesla filed a 10-Q?' }, { fetcher: async () => ({ ok: false, status: 503 }), now }), /503/); });
test('reading the question', () => {
  assert.deepEqual(readAsk({ question: 'List all 8-Ks X filed between 2024-07-01 and 2024-09-30' }, now).forms, ['8-K']);
  assert.deepEqual(readAsk({ question: '10-Q for Q3 2026' }, now).fiscal, { q: 3, y: 2026 }); assert.equal(readAsk({ question: '8-K', period: 'last 30 days' }, now).from, '2026-11-29');
  assert.deepEqual(readAsk({ question: 'Did it file on March 5, 2026?' }, now).from, '2026-03-05'); assert.deepEqual(readAsk({ question: 'insider sales at X' }, now).topics, []);
  assert.deepEqual(namesIn('Did Procter & Gamble file its 10-K?'), ['Procter & Gamble']);
});
test('fiscal quarters, 52-week years included', () => { assert.deepEqual(fiscalOf('2026-10-31', '0131'), { q: 3, y: 2027 }); assert.deepEqual(fiscalOf('2026-10-02', '1231'), { q: 3, y: 2026 }); assert.deepEqual(fiscalOf('2026-06-27', '0925'), { q: 3, y: 2026 }); assert.deepEqual(fiscalOf('2026-11-22', '0830'), { q: 1, y: 2027 }); });
test('a balance is set beside the most recent earlier balance in the same filing', async () => { const a = await ask('What total assets did Tesla report in its latest 10-Q?'); assert.match(a.answer, /total assets USD 1\.20 trillion against USD 100\.0 billion at 31 December 2025/); });
test('the accession number is given when asked for', async () => { const a = await ask('Tesla latest 10-Q: filing date and accession number?'); assert.match(a.answer, /Accession number Q3\./); assert.equal(a.accession_number, 'Q3'); });
test('a quarter beside a form that covers no period means the filing dates', async () => {
  const a = await ask('Did Tesla file an 8-K in the third quarter of 2026 (1 July to 30 September 2026)?', { entity: 'Tesla' }); assert.equal(a.filed, false); assert.match(a.answer, /between 1 July 2026 and 30 September 2026/); assert.doesNotMatch(a.answer, /fiscal/);
  assert.equal((await ask('How many 8-Ks did Tesla file in Q4 2026?', { entity: 'Tesla' })).filing_count, 2);
});
test('a stated period end picks that quarter', async () => { assert.equal((await ask('Did Tesla file a 10-Q for the quarter ended June 30, 2026?', { entity: 'Tesla' })).filed, false); assert.equal((await ask('Did Tesla file a 10-Q for the quarter ended September 30, 2026?', { entity: 'Tesla' })).filed, true); });
test('several companies are each looked up and put in order', async () => {
  const a = await ask('Order them by who filed the annual report for fiscal 2025 first, with dates.', { entity: 'Tesla (CIK 1318605) and ASML (CIK 937966)' }); assert.match(a.answer, /^Tesla, Inc\. \(TSLA\) filed first/); assert.match(a.answer, /2\. ASML HOLDING NV/); assert.equal(a.filing_count, 2);
});
test('"the year to" a date is the twelve months before it', () => { const a = readAsk({ question: 'The list was read on 24 December 2026. 10-K filings in the year to 24 December 2026?' }, new Date('2026-12-29T00:00:00Z')); assert.equal(a.from, '2025-12-24'); assert.equal(a.to, '2026-12-24'); });
test('"since" a month starts on its first day, "after" it on the next month', () => { const f = (x) => readAsk({ question: `Apple 10-K filings ${x}` }, new Date('2026-12-30T00:00:00Z')); assert.equal(f('since Oct 2025').from, '2025-10-01'); assert.equal(f('since Oct 2025').fiscal, null); assert.equal(f('after December 2025').from, '2026-01-01'); });

test('a newer quarterly report is seen before a company is called behind', async () => {
  const a = await ask('Tesla (TSLA): annual 10-K filing status?'); assert.match(a.answer, /^CURRENT as of/); assert.doesNotMatch(a.answer, /BEHIND/); assert.match(a.answer, /newest periodic report is the 10-Q/);
  assert.match((await ask('Quick check before I update the tracker: has the latest 10-K been filed?', { entity: 'Ticker TSLA' })).answer, /Tesla/);
});
test('a plain "date to date" window and "around" a date are read as filing-date windows', () => {
  const w = readAsk({ question: 'Monitor DELTA AIR LINES, INC for 8-K current report filings, 2026-04-25 to 2026-06-24. What appeared and when?' }, now); assert.equal(w.from, '2026-04-25'); assert.equal(w.to, '2026-06-24');
  const a = readAsk({ question: 'Verify whether NVIDIA Corp. (NVDA) filed 8-K around 2026-12-07, distinguishing filingDate from reportDate.' }, now); assert.equal(a.around, '2026-12-07'); assert.equal(a.from, '2026-11-30'); assert.equal(a.to, '2026-12-14');
  // a quarter's own dates beside a 10-Q still name the quarter, not a filing window
  assert.equal(readAsk({ question: 'Latest 10-K of Apple?' }, now).from, null);
});
test('a ticker written before the name in brackets finds the listed company, not a namesake', async () => {
  const { findCompany } = await import('../src/filings.js');
  const hits = { cb: [E('1', 'CB Financial Services, Inc. (CBFV)', 'CBFV', 50), E('896159', 'Chubb Ltd (CB)', 'CB', 90)], 'chubb ltd': [E('896159', 'Chubb Ltd (CB)', 'CB', 90)] };
  const f = async (u) => ({ ok: true, json: async () => ({ hits: { hits: hits[decodeURIComponent(/keysTyped=([^&]*)/.exec(u)[1]).toLowerCase()] || [] } }) });
  assert.equal((await findCompany('CB (Chubb Ltd)', { fetcher: f })).cik, '896159');
  assert.equal((await findCompany('CB Financial Services', { fetcher: async (u) => ({ ok: true, json: async () => ({ hits: { hits: [E('1', 'CB Financial Services, Inc. (CBFV)', 'CBFV', 50)] } }) }) })).cik, '1');
});

test('a quarter named by the month it ended in, and the up-to-date question in other words', async () => {
  const { readAsk } = await import('../src/filings.js'), now = new Date('2026-12-31T12:00:00Z');
  const a = readAsk({ question: 'Did NVDA file a 10-Q for the quarter that ended in October 2026, and how many days after the period end was it filed?' }, now);
  assert.equal(a.ended, '2026-10-31'); assert.equal(a.inMonth, true); assert.equal(a.from, null); assert.equal(a.to, null); assert.equal(a.fiscal, null);
  assert.equal(readAsk({ question: 'Show the 10-Q of Apple for the quarter ending June 2026.' }, now).ended, '2026-06-30');
  assert.equal(readAsk({ question: 'Has Costco filed its 10-K for the year which closed in August 2026?' }, now).ended, '2026-08-31');
  const b = readAsk({ question: 'Microsoft 10-Q for the period that ended on 30 September 2026?' }, now); assert.equal(b.ended, '2026-09-30'); assert.equal(b.inMonth, false);
  // a month a filing was made in is still a filing window, not a period end
  const c = readAsk({ question: 'Did Tesla file an 8-K in October 2026?' }, now); assert.equal(c.ended, null); assert.equal(c.from, '2026-10-01'); assert.equal(c.to, '2026-10-31');
  const d = readAsk({ question: 'Which 10-Q did Ford file during November 2026?' }, now); assert.equal(d.ended, null); assert.equal(d.from, '2026-11-01');
  for (const q of ['Is Boeing up to date with its periodic SEC reports?', 'Is Intel current with its quarterly and annual filings?', 'Is Peloton behind on its SEC reporting?', 'Is GameStop late with its required SEC filings?']) { const r = readAsk({ question: q }, now); assert.equal(r.upToDate, true, q); assert.deepEqual(r.forms, ['10-K', '10-Q'], q); }
  assert.equal(readAsk({ question: 'What did Boeing report in its latest 8-K?' }, now).upToDate, false);
  assert.equal(readAsk({ question: 'Give me the current CEO named in Apple filings.' }, now).upToDate, false);
});

test('the weekday of a filing is written out when the question asks for it', async () => {
  const { wday } = await import('../src/filings.js');
  assert.equal(wday('2026-06-18', 'What is the accession number and filing date, and on what weekday was it filed?'), 'Thursday, ');
  assert.equal(wday('2026-10-30', 'Which day of the week did Apple file its 10-K?'), 'Friday, ');
  assert.equal(wday('2026-11-02', 'Was the 10-Q filed on a Monday?'), 'Monday, ');
  assert.equal(wday('2026-06-18', 'When did Honda file its 20-F?'), ''); assert.equal(wday('2026-06-18', 'How many days after the period end was it filed?'), '');
});
