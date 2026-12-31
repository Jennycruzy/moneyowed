import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { answerScreen, index, search, wordLike, apart, ownership, readAsk, load } from '../src/sanctions.js';
import { csvRows, readOfac, readEu, readUk, readUn, birth, build } from '../src/sanctionsbuild.js';

const E = (k, l, id, t, n, more = {}) => ({ k, l, id, t, p: 'TEST', d: '', n: [].concat(n), w: [], b: [], c: [], x: [], ...more }), SDN = 'US OFAC SDN list', NON = 'US OFAC non-SDN list', EU = 'EU consolidated list', UN = 'UN Security Council list', UK = 'UK Sanctions List';
const ROWS = [
  E('ofac', SDN, '1', 'individual', ['LAVROV, Sergei Viktorovich', 'LAVROV, Sergey'], { b: ['1950-03-21'], c: ['Russia'] }), E('uk', UK, 'R1', 'individual', ['Sergei Viktorovich Lavrov'], { b: ['1950-03-21'], c: ['Russia'] }), E('eu', EU, 'E1', 'individual', ['Сергей Викторович ЛАВРОВ', 'Sergey Viktorovich LAVROV'], { b: ['1950-03-21'] }),
  E('ofac', SDN, '2', 'entity', ['HIZBALLAH']), E('uk', UK, 'R2', 'entity', ['Hizballah', 'Hezbollah']), E('eu', EU, 'E2', 'entity', ['Hizballah Military Wing']),
  E('ofac', NON, '3', 'entity', ['HUAWEI TECHNOLOGIES CO., LTD.']), E('ofac', SDN, '4', 'entity', ['LAZARUS GROUP'], { x: ['0x098B716B8Aaf21512996dC57EB0615e2383E2f96'] }), E('ofac', SDN, '5', 'vessel', ['EBANO', 'MARIA GRACE'], { x: ['IMO7406784'] }),
  E('uk', UK, 'R3', 'individual', ['Roman Arkadyevich ABRAMOVICH', 'Roman ABRAMOVICH'], { b: ['1966-10-24'] }), E('un', UN, 'U1', 'entity', ['BERING TRADE']), E('un', UN, 'U2', 'individual', ['ABDUL RAHMAN AL-JAMAL']), E('eu', EU, 'E3', 'individual', ['Ivan Petrovich PAVLICHENKO']),
];
const M = Object.fromEntries(['ofac', 'eu', 'un', 'uk'].map((k) => [k, { read: '2026-12-29', entries: 1 }])), ix = index(ROWS, M), ask = (question, name) => answerScreen({ question, name }, { ix, now: new Date('2026-12-29T19:00:00Z') });

test('a full name with an agreeing birth date is a match on every list that holds it', async () => {
  const a = await ask('Screen Sergey Lavrov born 21 March 1950', 'Sergey Lavrov'); assert.equal(a.status, 'match'); assert.equal(a.matched, true); assert.equal(a.matches.length, 3); assert.match(a.answer, /Not found on: UN Security Council\./);
});
test('the same name with another birth date is a likely false positive, not a match', async () => { const a = await ask('Screen Sergei Lavrov, DOB 5 May 1991, Latvia', 'Sergei Lavrov'); assert.equal(a.status, 'likely_false_positive'); assert.equal(a.matched, false); assert.match(a.answer, /1991-05-05 against 1950-03-21/); });
test('a match is followed to lists that spell it another way', async () => { const a = await ask('Screen Hezbollah', 'Hezbollah'); assert.match(a.answer, /HIZBALLAH on the US OFAC SDN list/); assert.match(a.answer, /Not found on: UN Security Council\./); assert.match(a.answer, /Close entries to review: Hizballah Military Wing on the EU/); });
test('the list asked about is answered first', async () => {
  assert.match((await ask('Is Huawei on the OFAC SDN list?', 'Huawei Technologies Co., Ltd.')).answer, /^NOT ON THE OFAC SDN LIST, but on OFAC's separate non-SDN list/);
  assert.match((await ask('Is Roman Abramovich sanctioned by the US?', 'Roman Abramovich')).answer, /^NOT ON the US OFAC .* but found on another list/);
});
test('wallets and ship numbers are matched exactly, never by resemblance', async () => {
  assert.match((await ask('Is wallet 0x098B716B8Aaf21512996dC57EB0615e2383E2f96 sanctioned?')).answer, /belongs to LAZARUS GROUP/); assert.equal((await ask('Is 0x098B716B8Aaf21512996dC57EB0615e2383E2f97 sanctioned?')).matched, false); assert.equal((await ask('Is the vessel with IMO 7406784 sanctioned?')).matched, true);
});
test('spelling, script and joined words', () => {
  const top = (n, person = true) => search(ix, n, { person })[0]; assert.equal(top('Сергей Лавров').entry.id === '1' || top('Сергей Лавров').score > 0.9, true); assert.ok(top('Sergej Lavrow').score >= 0.84); assert.ok(top('Abdul Rahman Aljamal').score >= 0.84); assert.ok(top('Lazarus Gruop', false).score >= 0.84);
  assert.ok(wordLike('yevgeniy', 'evgenii') > 0.9); assert.equal(wordLike('petrov', 'petrovich'), 0); assert.equal(apart('abcdef', 'xyz'), 99);
});
test('names that only look alike are not flagged', () => { for (const [n, p] of [['Boeing', false], ['Ivan Petrov', true], ['Maria Garcia', true], ['Microsoft', false], ['John Smith', true]]) assert.ok(!(search(ix, n, { person: p })[0]?.score >= 0.84), n); });
test('shares of blocked owners are added; owners said to be clean are not', () => {
  assert.equal(ownership('X is owned 30% by one SDN and 25% by another SDN. Is it blocked?').sum, 55); const b = ownership('SDN Oleg D owns 45% and a non-sanctioned investor owns 55%. Blocked under the 50% rule?'); assert.equal(b.sum, 45); assert.equal(b.us, false); assert.equal(ownership('A owns 60% and B owns 40% of the company'), null);
});
test('the question is read: name, birth date, country, lists', () => { const a = readAsk({ question: "Screen 'Ivan Petrov, DOB 1974, Cyprus' against the OFAC SDN and EU consolidated lists" }); assert.deepEqual(a.names, ['Ivan Petrov']); assert.equal(a.born, '1974'); assert.deepEqual(a.asked, ['ofac', 'eu']); });
test('nothing to screen, and a list that could not be read, are both said', async () => {
  assert.equal((await ask('Is this ok?')).status, 'name_missing'); const part = index(ROWS.filter((r) => r.k !== 'eu'), { ofac: M.ofac, un: M.un, uk: M.uk }); assert.match((await answerScreen({ question: 'Screen John Smith', name: 'John Smith' }, { ix: part })).answer, /not checked: EU consolidated/); await assert.rejects(answerScreen({ name: 'John Smith' }, { ix: index([], {}) }));
});
test('the publishers\' files are read: quoting, aliases, remarks', async () => {
  const all = async (g) => { const o = []; for await (const r of g) o.push(r); return o; }; assert.deepEqual(await all(csvRows(['a,"b ""q"", c\nd",e\r\n1,2', ',3'])), [['a', 'b "q", c\nd', 'e'], ['1', '2', '3']]);
  const [o] = await readOfac({ sdn: ['7,"DOE, Jon","individual","SDGT] [IFSR",-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,"DOB 05 Dec 1954; nationality Iran; Digital Currency Address - ETH 0x098B716B8Aaf21512996dC57EB0615e2383E2f96; a.k.a. \'JD\'."\r\n'], alt: ['7,1,"aka","DOH, John",-0- \r\n'], add: ['7,1,-0- ,"Tehran","Iran",-0- \r\n'] });
  assert.deepEqual([o.n, o.w, o.b, o.c, o.p], [['DOE, Jon', 'DOH, John'], ['JD'], ['1954-12-05'], ['Iran'], 'SDGT, IFSR']); assert.equal(o.x[0].length, 42);
  const [e] = await readEu({ eu: ['Entity_LogicalId;Entity_EU_ReferenceNumber;Entity_SubjectType;Entity_SubjectType_ClassificationCode;NameAlias_WholeName;BirthDate_Year\n13;EU.1;P;person;A B;1960\n13;EU.1;P;person;A Bee;\n'] }); assert.equal(e.t, 'individual'); assert.deepEqual(e.n, ['A B', 'A Bee']); await assert.rejects(readEu({ eu: ['x;y\n1;2\n'] }));
  const [k] = await readUk({ uk: ['Report Date\nUnique ID,Name 6,Name 1,Name type,Designation Type,D.O.B\nR9,DOE,Jon,Primary Name,Individual,dd/mm/1957\n'] }); assert.deepEqual([k.n, k.b, k.t], [['Jon DOE'], ['1957'], 'individual']);
  const [u] = await readUn({ un: ['<X><INDIVIDUAL><FIRST_NAME>JON</FIRST_NAME><SECOND_NAME>DOE</SECOND_NAME><REFERENCE_NUMBER>Q1</REFERENCE_NUMBER><INDIVIDUAL_DATE_OF_BIRTH><YEAR>1957</YEAR></INDIVIDUAL_DATE_OF_BIRTH></INDI', 'VIDUAL></X>'] }); assert.deepEqual([u.n, u.b], [['JON DOE'], ['1957']]); assert.equal(birth('circa 1960'), '1960');
});
test('a file cut short never replaces a longer list', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lists-')), real = globalThis.fetch, body = (n) => `<L>${Array.from({ length: n }, (_, i) => `<ENTITY><FIRST_NAME>FIRM ${i}</FIRST_NAME><REFERENCE_NUMBER>${i}</REFERENCE_NUMBER></ENTITY>`).join('')}</L>`, log = [];
  try { for (const n of [900, 500, 890]) { globalThis.fetch = async () => new Response(body(n)); await build(d, { only: ['un'], log: (x) => log.push(x) }); } } finally { globalThis.fetch = real; }
  assert.match(log[1], /kept the last copy/); assert.match(log[2], /890 entries/); assert.equal(load(d).entries.length, 890); fs.rmSync(d, { recursive: true });
});
test('several names in one field are screened one by one', async () => {
  const a = await ask('Are any of these sanctioned: Sinopec, Lazarus Group, Maersk?', 'Sinopec, Lazarus Group, Maersk'); assert.equal(a.matched, true); assert.match(a.answer, /Sinopec: NO MATCH/); assert.match(a.answer, /Lazarus Group: MATCH/);
  assert.deepEqual(readAsk({ question: 'Is LAVROV, Sergey on the list?', name: 'LAVROV, Sergey' }).names, ['LAVROV, Sergey']); assert.deepEqual(readAsk({ question: 'Are these companies sanctioned?', name: 'Huawei Technologies Co., Ltd.' }).names.length, 1);
  assert.equal(readAsk({ question: "Screen 'Jon Doe' and 'Ann Roe' on the UN list", name: 'Ann Roe' }).names.length, 2);
});
test('an alert with both birth dates is judged on them', async () => {
  const q = (d) => `Screening alert: customer 'Ahmad Hasan', DOB ${d}, national of Jordan, hit on OFAC entry 'HASSAN, Ahmed' DOB 14 Jul 1961, Sudan. True match or false positive?`;
  const a = await ask(q('2 Feb 1985'), 'Ahmad Hasan'); assert.equal(a.status, 'likely_false_positive'); assert.equal(a.matched, false); assert.match(a.answer, /differ by 24 years/); assert.match(a.answer, /Jordan against Sudan/);
  assert.equal((await ask(q('14 July 1961').replace('Jordan', 'Sudan'), 'Ahmad Hasan')).status, 'match');
});
test('two records in the question, and how aliases are used', async () => {
  const a = await ask("Screening target 'John Smith', DOB 1990-01-01, USA, against UN Security Council Sanctions entry 'John Smith', DOB 1955-11-23, UK.", 'John Smith'); assert.equal(a.status, 'likely_false_positive'); assert.match(a.answer, /No entry named John Smith is on the lists/);
  assert.equal((await ask('How do you use aliases vs. legal names in your decision?', 'Lazarus Group')).status, 'explained'); assert.match((await ask('Is the ship EBANO sanctioned?', 'EBANO')).answer, /IMO 7406784/);
});

test('a party is compared with the list entry the question names, and swapped name order does not clear a hit', async () => {
  const { namedEntry, swappedNames, index } = await import('../src/sanctions.js');
  const ix = index([{ k: 'uk', l: 'UK Sanctions List', id: 'AQD0120', t: 'individual', p: "Isil (Da'esh) and Al-Qaeda", d: '2008-10-27', n: ['ADEM YILMAZ'], w: ['Talha'], b: ['1978-11-04'], c: ['Turkey', 'Germany'], x: [] }]);
  const a = namedEntry({ name: 'Thibault Yilmaz', question: 'Determine whether Thibault Yilmaz (born 21-09-1986) is the individual designated under UniqueID AQD0120 (ADEM YILMAZ) on the UK FCDO Sanctions List. Report the exact code and authority.' }, ix);
  assert.equal(a.status, 'likely_false_positive'); assert.match(a.answer, /^NO: Thibault Yilmaz is not shown to be the person designated under AQD0120\./); assert.match(a.answer, /Foreign, Commonwealth & Development Office \(FCDO\)/); assert.match(a.answer, /the birth date differs by 8 years \(1986-09-21 against 1978-11-04\)/); assert.match(a.answer, /shares only Yilmaz/);
  const b = namedEntry({ question: 'Alert review: is our customer Adem Yilmaz, born 04.11.1978, the person listed under UK entry AQD0120?' }, ix); assert.equal(b.status, 'match'); assert.match(b.answer, /^YES ON THE DATA HELD/);
  assert.equal(namedEntry({ question: 'Is Thibault Yilmaz, born 21-09-1986, the person designated under UK entry AQD0120?' }, ix).status, 'likely_false_positive');
  assert.equal(namedEntry({ name: 'Maria Gonzalez', question: 'Screen Maria Gonzalez, born 1985-02-10, against all lists.' }, ix), null); assert.equal(namedEntry({ name: 'Adem Yilmaz', question: 'Is Adem Yilmaz listed?' }, ix), null);
  const s = swappedNames({ name: 'pierre laurent', question: "Client 'pierre laurent' (French, DOB 1992-03-03) — OFAC list has 'laurent pierre' with same DOB but first/last names swapped; decide." }); assert.equal(s.listed, 'laurent pierre'); assert.equal(s.born, '1992-03-03'); assert.match(s.say, /^TREAT IT AS A LIKELY TRUE MATCH: hold and escalate/);
  assert.equal(swappedNames({ name: 'Laurent Pierre', question: 'Is Laurent Pierre on the OFAC list?' }), null); assert.equal(swappedNames({ question: "List has 'Anna Smith', client is 'John Smith', same DOB, names swapped?" }), null);
});

test('different listed people who share a short alias are not called one party', async () => {
  const rows = [E('uk', UK, 'SYR0409', 'individual', ['Mohammad Hassan Kanjou', 'Muhammad Hassan'], { c: ['Syria'] }), E('eu', EU, 'EU.341.63', 'individual', ['Mohammad Hassan Akhund'], { c: ['Afghanistan'] }), E('un', UN, 'TAi.002', 'individual', ['MOHAMMAD HASSAN AKHUND'], { c: ['Afghanistan'] }), E('ofac', SDN, '15590', 'individual', ['Maysar Ali Musa Abdallah AL-JUBURI', 'Muhammad Hassan'], { b: ['1976-06-01'], c: ['Iraq'] }), E('ofac', SDN, '900', 'individual', ['Viktor Petrovich Sidorenko'], { b: ['1970-03-02'] }), E('eu', EU, 'EU.900', 'individual', ['Viktor Petrovich Sidorenko'], { b: ['1970-03-02'] })];
  const ix2 = index(rows, M), ask2 = (question) => answerScreen({ question }, { ix: ix2, now: new Date('2026-12-29T19:00:00Z') });
  const a = await ask2('Our customer is Mohammad Al-Hassan, born 1 January 1980 in Jordan. Is there a sanctions hit?');
  assert.match(a.answer, /closely matches \d different listed people, and each has to be ruled out by itself/); assert.doesNotMatch(a.answer, /The same party is also listed as/); assert.doesNotMatch(a.answer, /Kanjou is also listed as Maysar/);
  assert.match(a.answer, /\(1\) .*\[[^\]]*birth date[^\]]*\] \(2\) /);
  // one person on two lists under the same full name is still one party
  const b = await ask2('Screen Viktor Petrovich Sidorenko against sanctions lists.'); assert.doesNotMatch(b.answer, /different listed people/); assert.match(b.answer, /US OFAC SDN/); assert.match(b.answer, /EU consolidated/);
  const c = await ask2('Is Mohammad Hassan Akhund sanctioned?'); assert.doesNotMatch(c.answer, /different listed people/);
});

test('a screened name is compared with a list entry quoted in the question', async () => {
  const { quotedPair } = await import('../src/sanctions.js');
  const a = quotedPair({ question: "Screening target 'Al-Baraka Trading Ltd', registered in UAE, against EU Sanctions List entry 'Al Baraka Import Export LLC', registered in Syria." });
  assert.equal(a.status, 'possible_match'); assert.match(a.answer, /^POSSIBLE MATCH, NOT A CONFIRMED HIT: Al-Baraka Trading Ltd shares its distinctive name with the listed Al Baraka Import Export LLC, but 3 things differ/); assert.match(a.answer, /the country of registration differs \(UAE against Syria\)/); assert.match(a.answer, /2 of 5 name words are shared/);
  const b = quotedPair({ question: 'Compare our customer "Sunrise Shipping LLC" against the OFAC SDN entry "Sunrise Shipping LLC". Both are registered in Panama. Match?' }); assert.equal(b.status, 'match'); assert.match(b.answer, /both are registered in Panama/);
  assert.equal(quotedPair({ question: 'Is "Northwind Foods GmbH" a hit against the sanctions list entry "Volga Steel OJSC"?' }).status, 'likely_false_positive');
  assert.equal(quotedPair({ question: 'Screen "Petro Star Trading FZE" registered in UAE versus the listed "Petrostar Energy Trading LLC" registered in Iran.' }).status, 'possible_match');
  // one name, or no comparison asked: the lists are searched as usual
  assert.equal(quotedPair({ question: 'Is Sergei Lavrov on the OFAC list?' }), null); assert.equal(quotedPair({ question: 'Check "Acme Ltd" against sanctions lists.' }), null);
  const c = await ask("Screening target 'Al-Baraka Trading Ltd', registered in UAE, against EU Sanctions List entry 'Al Baraka Import Export LLC', registered in Syria.", 'Al-Baraka Trading Ltd'); assert.equal(c.status, 'possible_match'); assert.equal(c.matched, true);
});
