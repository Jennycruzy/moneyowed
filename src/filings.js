// Has a company filed it, when was it accepted, and what figures did it report? Read live from the SEC's own open data
// (EDGAR submissions, XBRL company facts and the EDGAR search index). Nothing is estimated: a figure is shown only when it is
// tagged in the filing named, a filing that is not listed is reported as not listed at the time of the check, and a filing
// kept by another regulator is not answered from here.
const UA = 'filing-reader/1.0', DATA = 'https://data.sec.gov', SEARCH = 'https://efts.sec.gov/LATEST/search-index';
const memo = new Map(); let gate = Promise.resolve();
// one source, polite: a call every 130 ms at most, each answer kept five minutes
export async function get(url, fetcher = fetch) {
  const hit = memo.get(url); if (hit && Date.now() - hit.at < 300e3 && fetcher === fetch) return hit.v;
  const turn = gate; let free; gate = new Promise((r) => { free = r; }); await turn; setTimeout(free, fetcher === fetch ? 130 : 0);
  for (let i = 0; ; i++) {
    let r; try { r = await fetcher(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(9000) }); } catch (e) { if (i) throw new Error('SEC data did not answer'); continue; }
    if (r.status === 404) return null;
    if (r.ok) { const v = await r.json(); if (fetcher === fetch) { if (memo.size > 400) memo.delete(memo.keys().next().value); memo.set(url, { at: Date.now(), v }); } return v; }
    if (i || r.status === 403 || r.status === 429) throw new Error(`SEC data answered ${r.status}`); await new Promise((s) => setTimeout(s, 400));
  }
}

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], MRE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const mi = (s) => MON.findIndex((m) => m.slice(0, 3).toLowerCase() === s.slice(0, 3).toLowerCase()), iso = (d) => new Date(d).toISOString().slice(0, 10), p2 = (x) => String(x).padStart(2, '0');
// the weekday is written out when the question asks for it or for the day of the week
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const wday = (s, text) => (/\bweek-?day\b|\bday\s+of\s+the\s+week\b|\bwhich\s+day\b|\bwhat\s+day\b|\bon\s+a\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i.test(text || '') ? `${WD[new Date(`${s.slice(0, 10)}T00:00:00Z`).getUTCDay()]}, ` : '');
const day = (s) => { const [y, m, d] = s.slice(0, 10).split('-'); return `${+d} ${MON[+m - 1]} ${y}`; }, last = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const eastern = (z) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).formatToParts(new Date(z)), g = (t) => (t === 'timeZoneName' ? (/-4|EDT/.test(f.find((x) => x.type === t)?.value) ? 'EDT' : 'EST') : f.find((x) => x.type === t)?.value); return `${g('day')} ${g('month')} ${g('year')}, ${g('hour')}:${g('minute')} ${g('timeZoneName')} (${new Date(z).toISOString().slice(11, 16)} UTC)`; };

// ---- what is asked: forms, 8-K items, dates, figures
export const ITEMS = { '1.01': 'entry into a material agreement', '1.02': 'end of a material agreement', '1.03': 'bankruptcy or receivership', '1.04': 'mine safety', '1.05': 'material cybersecurity incident', '2.01': 'completed purchase or sale of assets', '2.02': 'results of operations', '2.03': 'new direct financial obligation', '2.04': 'event that speeds up an obligation', '2.05': 'exit or disposal costs', '2.06': 'material impairment', '3.01': 'delisting or listing-rule notice', '3.02': 'unregistered share sale', '3.03': 'change to holders\' rights', '4.01': 'change of auditor', '4.02': 'earlier financial statements no longer to be relied on', '5.01': 'change of control', '5.02': 'change of directors or officers', '5.03': 'change to charter or bylaws', '5.07': 'shareholder vote results', '7.01': 'Regulation FD disclosure', '8.01': 'other events', '9.01': 'financial statements and exhibits' };
const TOPIC = [['1.05', /\b(?:cyber\s*-?\s*(?:security|attack|incident|breach)?|data\s+breach|ransomware|hack(?:ed)?)\b/i], ['1.03', /\bbankruptc|\breceivership|chapter\s+11/i], ['4.02', /\b(?:restat\w+|non-?reliance)\b/i], ['4.01', /\b(?:change\s+of\s+auditor|auditor\s+(?:change|resign\w*|dismiss\w*)|new\s+auditor)\b/i], ['3.01', /\bdelist\w*|listing\s+(?:rule|notice)/i], ['5.02', /\b(?:(?:ceo|cfo|director|officer|executive)s?\s+(?:change|departure|resign\w*|appoint\w*|transition)|(?:departure|resignation|appointment)\s+of\s+(?:a\s+|the\s+|its\s+)?(?:ceo|cfo|director|officer|chief))/i], ['2.02', /\b(?:earnings\s+release|results\s+of\s+operations|quarterly\s+results\s+8-k)\b/i], ['5.07', /\b(?:shareholder|stockholder)\s+vote/i], ['2.06', /\bimpairment\b/i]];
const FORMS = [['10-K', /\b(?:form\s+)?10-?\s?ks?\b|\bannual\s+(?:report|filing)\b/i], ['10-Q', /\b(?:form\s+)?10-?\s?qs?\b|\bquarterly\s+(?:report|filing)\b/i], ['8-K', /\b(?:form\s+)?8-?\s?ks?\b|\bcurrent\s+report\b/i], ['20-F', /\b20-?\s?fs?\b/i], ['6-K', /\b6-?\s?ks?\b/i], ['40-F', /\b40-?\s?fs?\b/i], ['DEF 14A', /\b(?:def\s*14a|proxy\s+statement)\b/i], ['S-1', /\bs-?1\b(?!\d)/i], ['S-3', /\bs-3\b/i], ['S-4', /\bs-4\b/i], ['S-8', /\bs-8\b/i], ['4', /\bform\s+4\b|\binsider\s+(?:trad\w+|transactions?|sales?|purchases?|filings?)\b/i], ['3', /\bform\s+3\b/i], ['144', /\bform\s+144\b/i], ['13F-HR', /\b13-?f\b/i], ['SCHEDULE 13D', /\b13-?d\b/i], ['SCHEDULE 13G', /\b13-?g\b/i], ['NT 10-K', /\bnt\s*10-?k\b/i], ['NT 10-Q', /\bnt\s*10-?q\b/i], ['11-K', /\b11-?k\b/i], ['SD', /\bform\s+sd\b/i], ['424B', /\b424b\d?\b|\bprospectus\b/i]];
const ELSEWHERE = /\b(ASX|SEDAR\+?|Companies\s+House|RNS|LSE|London\s+Stock\s+Exchange|HKEX(?:news)?|SEBI|BSE|NSE|EDINET|TSX|FCA|ESMA|BaFin|ASIC|JPX|SGX|KRX|DART|FDA|EPA|FCC|FERC|USPTO|FINRA|CFTC|EMA)\b/;
const TAGS = {
  revenue: [/\brevenues?\b|\bnet\s+sales\b|\bsales\s+figure|\btop\s+line\b/i, 'revenue', ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax']],
  gross: [/\bgross\s+(?:margin|profit)|\bmargins?\b/i, 'gross profit', ['GrossProfit']],
  cost: [/$^/, 'cost of revenue', ['CostOfRevenue', 'CostOfGoodsAndServicesSold']],
  operating: [/\boperating\s+(?:income|profit|margin|loss|results?)|\bmargins?\b|\bEBIT\b/i, 'operating income', ['OperatingIncomeLoss']],
  net: [/\bnet\s+(?:income|profit|loss|earnings)|\bearnings\b(?!\s+(?:per|release))|\bprofit(?:s|ability)?\b|\bbottom\s+line\b/i, 'net income', ['NetIncomeLoss', 'ProfitLoss']],
  eps: [/\bEPS\b|\bearnings\s+per\s+share/i, 'diluted earnings per share', ['EarningsPerShareDiluted']],
  cash: [/\bcash\b(?!\s+flow)|\bliquidity\b/i, 'cash and equivalents', ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents']],
  cfo: [/\bcash\s+flow|\boperating\s+cash/i, 'cash from operations', ['NetCashProvidedByUsedInOperatingActivities']],
  debt: [/\bdebt\b|\bborrowings?\b|\bleverage\b/i, 'long-term debt', ['LongTermDebtNoncurrent', 'LongTermDebt']],
  assets: [/\btotal\s+assets\b|\bassets\b/i, 'total assets', ['Assets']], liabilities: [/\bliabilit/i, 'total liabilities', ['Liabilities']],
  equity: [/\b(?:shareholders?|stockholders?)['’]?\s+equity|\bbook\s+value/i, 'shareholders\' equity', ['StockholdersEquity']],
  rnd: [/\bR\s?&\s?D\b|\bresearch\s+and\s+development/i, 'research and development expense', ['ResearchAndDevelopmentExpense']],
  capex: [/\bcap(?:ital)?\s*-?\s*ex(?:penditures?)?\b/i, 'capital expenditure', ['PaymentsToAcquirePropertyPlantAndEquipment']],
  buyback: [/\bbuy-?\s?backs?\b|\brepurchas/i, 'share repurchases', ['PaymentsForRepurchaseOfCommonStock']], inventory: [/\binventor(?:y|ies)\b/i, 'inventory', ['InventoryNet']],
  dividends: [/\bdividends?\b/i, 'dividend declared per share', ['CommonStockDividendsPerShareDeclared']],
};

export function readAsk(q = {}, now = new Date()) {
  const text = String(q.question || q.query || q.prompt || '').replace(/[\u2010-\u2014]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 4000), period = String(q.period || '').trim().slice(0, 120); let t = `${text} ${period && !text.toLowerCase().includes(period.toLowerCase()) ? `| ${period}` : ''}`;
  const forms = FORMS.filter(([, re]) => re.test(t)).map(([f]) => f), stated = [...t.matchAll(/\bitems?\s+(\d\.\d{2})\b/gi)].map((m) => m[1]).filter((x) => ITEMS[x]);
  // "periodic filing currency", "up to date with its SEC reports": the annual and quarterly reports are what is meant
  const upToDate = /\bperiodic\s+(?:filings?|reports?|reporting)\b|\b(?:filing|reporting)\s+(?:currency|status)\b|\b(?:current|up[- ]to[- ]date|delinquent|behind|late)\s+(?:in|on|with)\s+(?:its|their|the|all\s+(?:of\s+)?its)?\s*(?:(?:SEC|periodic|quarterly|annual|regulatory|required|Exchange\s+Act)\s+(?:and\s+)?){0,3}(?:filings?|reports?|reporting)\b|\bperiodic\s+SEC\s+(?:filings?|reports?|reporting)\b/i.test(t); if (upToDate && !forms.length) forms.push('10-K', '10-Q');
  let items = stated; const cyber = TOPIC[0][1].test(t);
  if (!items.length && (!forms.length || forms.includes('8-K'))) items = TOPIC.filter(([, re]) => re.test(t)).map(([i]) => i).slice(0, 2);
  if (items.length && !forms.length) forms.push('8-K');
  const today = iso(now), y0 = now.getUTCFullYear(); let from = null, to = null, said = null, fiscal = null, around = null, m;
  let ended = null, inMonth = false;
  const D = `(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MRE}\\.?,?\\s+\\d{4}|${MRE}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4})`, dt = (s) => { if (/^\d{4}-/.test(s)) return s; const y = /\d{4}/.exec(s)[0], mo = mi(new RegExp(MRE, 'i').exec(s)[0]), d = /\b(\d{1,2})(?!\d)/.exec(s.replace(y, ''))[1]; return `${y}-${p2(mo + 1)}-${p2(d)}`; };
  // "1 April to 30 June 2026": the first date takes the second one's year
  t = t.replace(new RegExp(`\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+${MRE}|${MRE}\\s+\\d{1,2}(?:st|nd|rd|th)?)\\s+(to|until|through|and|-)\\s+${D}`, 'gi'), (all, a) => { const y = /\d{4}/.exec(all.slice(a.length))[0]; return `from ${a} ${y} to ${all.slice(a.length).replace(/^\s+(?:to|until|through|and|-)\s+/i, '')}`; }).replace(/\bfrom\s+from\b/gi, 'from').replace(/\bbetween\s+from\b/gi, 'between');
  const END = '(?:(?:that|which)\\s+)?(?:ended|ending|ends|closed|closing)';
  if ((m = new RegExp(`\\b(?:quarter|year|months?|period|weeks)\\s+${END}\\s+(?:on\\s+)?${D}`, 'i').exec(t))) ended = dt(m[1]);
  else if ((m = new RegExp(`\\b(?:quarter|year|months?|period)\\s+${END}\\s+(?:in\\s+|at\\s+the\\s+end\\s+of\\s+)?${MRE}\\.?,?\\s+(\\d{4})\\b`, 'i').exec(t))) { ended = `${m[2]}-${p2(mi(m[1]) + 1)}-${last(+m[2], mi(m[1]))}`; inMonth = true; }
  if (ended) t = t.replace(m[0], m[0].replace(/\d{4}-\d{2}-\d{2}|\d{4}/, ' ').replace(new RegExp(MRE, 'i'), ' '));
  if ((m = new RegExp(`\\b(?:year|(?:12|twelve)\\s+months)\\s+(?:up\\s+)?(?:to|until|through)\\s+${D}`, 'i').exec(t))) { to = dt(m[1]); from = `${+to.slice(0, 4) - 1}${to.slice(4).replace('-02-29', '-02-28')}`; }
  else if ((m = new RegExp(`(?:between|from)\\s+${D}\\s+(?:and|to|until|through)\\s+${D}`, 'i').exec(t))) { const [a, b] = m[0].match(new RegExp(D, 'gi')); from = dt(a); to = dt(b); }
  else if ((m = new RegExp(`${D}\\s*(?:to|until|through|thru|-|\\.\\.)\\s*${D}`, 'i').exec(t)) && dt(m[0].match(new RegExp(D, 'gi'))[0]) < dt(m[0].match(new RegExp(D, 'gi'))[1])) { const [a, b] = m[0].match(new RegExp(D, 'gi')); from = dt(a); to = dt(b); }
  else if ((m = new RegExp(`\\b(?:around|near|circa|about|close\\s+to|on\\s+or\\s+about|on\\s+or\\s+around)\\s+${D}`, 'i').exec(t))) { around = dt(m[1]); from = iso(new Date(Date.parse(around) - 7 * 864e5)); to = iso(new Date(Date.parse(around) + 7 * 864e5)); }
  else if ((m = new RegExp(`\\b(since|after|by|before|as\\s+of|until|up\\s+to|on)\\s+${D}`, 'i').exec(t))) { const d = dt(m[2]); if (/since|after/i.test(m[1])) from = d; else if (/^on$/i.test(m[1])) from = to = d; else to = d; }
  else if ((m = new RegExp(`\\b(since|after|from)\\s+(?:the\\s+(?:start|beginning)\\s+of\\s+)?${MRE}\\.?,?\\s+(\\d{4})\\b(?!\\s*(?:to|until|through|and|-)\\b)`, 'i').exec(t))) { const k = +m[3] * 12 + mi(m[2]) + (/after/i.test(m[1]) ? 1 : 0); from = `${Math.floor(k / 12)}-${p2(k % 12 + 1)}-01`; }
  else if ((m = /\b(since|after)\s+(?:the\s+)?(?:(start|beginning|end)\s+of\s+)?(20[012]\d)\b(?!-)/i.exec(t))) from = `${+m[3] + (/end/i.test(m[2] || '') || /after/i.test(m[1]) && !m[2] ? 1 : 0)}-01-01`;
  else if ((m = new RegExp(`\\bas\\s+of\\s+(?:the\\s+end\\s+of\\s+)?${MRE}\\.?\\s+(\\d{4})\\b`, 'i').exec(t))) to = `${m[2]}-${p2(mi(m[1]) + 1)}-${last(+m[2], mi(m[1]))}`;
  else if ((m = /\b(?:last|past|previous|trailing)\s+(\d+|six|three|twelve|two|a)?\s*(day|week|month|quarter|year)s?\b/i.exec(t)) && !(/\blast\s+(?:quarter|year)\b/i.test(m[0]) && forms.some((f) => /10-/.test(f)))) { const n = { six: 6, three: 3, twelve: 12, two: 2, a: 1 }[(m[1] || '').toLowerCase()] ?? (+m[1] || 1), d = new Date(now); if (/day/i.test(m[2])) d.setUTCDate(d.getUTCDate() - n); else if (/week/i.test(m[2])) d.setUTCDate(d.getUTCDate() - 7 * n); else d.setUTCMonth(d.getUTCMonth() - n * { month: 1, quarter: 3, year: 12 }[m[2].toLowerCase()]); from = iso(d); }
  else if (/\bthis\s+(week|month|year)\b/i.test(t)) { const w = /\bthis\s+(week|month|year)\b/i.exec(t)[1].toLowerCase(), d = new Date(now); if (w === 'week') d.setUTCDate(d.getUTCDate() - 7); else if (w === 'month') d.setUTCDate(1); else d.setUTCMonth(0, 1); from = iso(d); }
  else if (/\b(?:today|yesterday)\b/i.test(t)) { const d = new Date(now); if (/yesterday/i.test(t)) { d.setUTCDate(d.getUTCDate() - 1); to = iso(d); } from = iso(d); }
  if ((m = /\b(?:Q([1-4])|(first|second|third|fourth)[\s-]+(?:fiscal\s+)?quarter)\s*(?:of\s+)?(?:the\s+)?(?:fiscal\s+|FY\s*)?(?:year\s+)?['’]?(\d{4}|\d{2})?\b/i.exec(t))) fiscal = { q: +(m[1] || ['first', 'second', 'third', 'fourth'].indexOf(m[2].toLowerCase()) + 1), y: m[3] ? +(m[3].length === 2 ? `20${m[3]}` : m[3]) : null };
  else if ((m = /\b(?:FY|fiscal\s+(?:year\s+)?)\s*['’]?(\d{4}|\d{2})\b/i.exec(t))) fiscal = { q: null, y: +(m[1].length === 2 ? `20${m[1]}` : m[1]) };
  else if (!from && !to && (m = new RegExp(`\\b(?:(?:in|during|for|filed)\\s+)${MRE}\\.?\\s+(\\d{4})\\b`, 'i').exec(t))) { const mo = mi(m[1]); from = `${m[2]}-${p2(mo + 1)}-01`; to = `${m[2]}-${p2(mo + 1)}-${last(+m[2], mo)}`; }
  else if (!from && !to && (m = /\b(20[012]\d)\b(?!-)/.exec(t.replace(/\b0\d{9}-\d\d-\d{6}\b/g, '')))) { if (forms.some((f) => /^(?:10-K|10-Q|20-F|40-F)$/.test(f))) fiscal = { q: null, y: +m[1] }; else { from = `${m[1]}-01-01`; to = `${m[1]}-12-31`; } }
  // the dates of a quarter beside a 10-Q or 10-K say which quarter it covers, not when it was filed
  const periodic = forms.some((f) => /^(?:10-|20-F|40-F)/.test(f)); if (periodic && from && to && fiscal && Math.abs(Date.parse(to) - Date.parse(from) - (fiscal.q ? 91 : 364) * 864e5) < 6 * 864e5) { ended ||= to; from = to = null; }
  if (ended && periodic) fiscal = null; else ended = null;
  if (to && to > today) to = today; if (from && from > today) said = 'future';
  const topics = Object.entries(TAGS).filter(([, [re]]) => re.test(t.replace(/\binsider\s+sales?\b/gi, ''))).map(([k]) => k);
  const market = /\b(?:which|what|how\s+many|list|any)\s+(?:\w+\s+){0,3}(?:companies|issuers|registrants|firms|filers)\b/i.test(t) || /^(?:all|any|companies|sec|edgar|market|us\s+companies)$/i.test(String(q.entity || '').trim());
  return { upToDate, around, text: t, forms, ended, inMonth: inMonth && !!ended, ownYear: /\b(?:fiscal|FY)/i.test(t), items, cyber, from, to, said, fiscal, topics, market, many: /\b(?:how\s+many|list|all|every|any|count)\b/i.test(t), other: /\b(?:SEC|EDGAR)\b/.test(t) ? null : (ELSEWHERE.exec(t) || [])[1] || null, today };
}

// ---- which company
const norm = (s) => String(s || '').toLowerCase().replace(/\([^)]*\)|\/[a-z]{2,3}\/?/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(?:inc|incorporated|corp|corporation|co|company|companies|plc|ltd|limited|llc|lp|holdings?|group|the|nv|sa|ag|com|class|common|stock)\b/g, ' ').replace(/\s+/g, ' ').replace(/(?:\s+and)+\s*$/, '').trim();
export async function findCompany(name, { fetcher } = {}) {
  const raw = String(name || '').trim().replace(/^(?:stock\s+)?(?:ticker|symbol)(?:\s+symbol)?[\s:]+(?=\$?[A-Z]{1,5}\b)/i, '').replace(/['’]s$/i, '').slice(0, 90); if (!raw) return null;
  const cik = /^(?:CIK\s*)?0*(\d{3,10})$/i.exec(raw) || /\bCIK[\s:#]*0*(\d{3,10})\b/i.exec(raw); if (cik) return { cik: cik[1] };
  const tick = /\(\s*(?:NYSE|NASDAQ|AMEX)?\s*:?\s*([A-Z]{1,5}(?:[.-][A-Z])?)\s*\)/.exec(raw)?.[1] || (/^\$?[A-Z]{1,5}(?:[.-][A-Z])?$/.test(raw) ? raw.replace('$', '') : null), bare = raw.replace(/\([^)]*\)/g, ' ').trim();
  // "CB (Chubb Ltd)": the ticker comes first and the name sits in the brackets
  const inner = /\(([^)]{3,60})\)/.exec(raw)?.[1].trim(), front = !tick && inner && /^\$?[A-Z]{1,5}(?:[.-][A-Z])?$/.test(bare) ? bare.replace('$', '') : null;
  // EDGAR writes "ORACLE CORP": its search finds nothing for the long form of the same word
  const plain = front ? inner : bare; let spare = null; const short = plain.replace(/^The\s+/i, '').replace(/(?<=\w)-(?=\w)/g, ' ').replace(/\bCorporation\b/gi, 'Corp').replace(/\bIncorporated\b/gi, 'Inc').replace(/\bCompany\b/gi, 'Co').replace(/\bLimited\b/gi, 'Ltd').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim(), noForm = short.replace(/(?:\s+(?:Corp|Inc|Co|Ltd|PLC|LLC|N\.?V|S\.?A))+$/i, '');
  for (const ask of [...new Set([tick || front, plain, short, noForm].filter(Boolean))]) {
    const r = await get(`${SEARCH}?keysTyped=${encodeURIComponent(ask)}`, fetcher), hits = (r?.hits?.hits || []).map((h) => ({ cik: h._id, name: h._source.entity, tickers: String(h._source.tickers || '').split(/,\s*/).filter(Boolean), rank: h._source.rank || 0 }));
    if (ask === (tick || front)) { const tick = ask; const x = hits.find((h) => h.tickers.some((k) => k.replace('.', '-') === tick.replace('.', '-'))); if (x) return x; }
    const want = norm(ask); if (!want) continue;
    const fit = hits.map((h) => ({ ...h, n: norm(h.name) })).filter((h) => h.n === want || h.n.startsWith(`${want} `) || (h.tickers.length && want.startsWith(`${h.n} `) && h.n.length > 3)).sort((a, b) => (b.tickers.length > 0) - (a.tickers.length > 0) || (b.n === want) - (a.n === want) || b.rank - a.rank);
    // a bare name shared with shell and trust entities: the listed company is looked for before one of those is taken
    if (fit.length && !fit[0].tickers.length) for (const more of [`${bare} corp`, `${bare} inc`, `${bare} & co`]) {
      const x = ((await get(`${SEARCH}?keysTyped=${encodeURIComponent(more)}`, fetcher))?.hits?.hits || []).map((h) => ({ cik: h._id, name: h._source.entity, tickers: String(h._source.tickers || '').split(/,\s*/).filter(Boolean), rank: h._source.rank || 0 })).filter((h) => h.tickers.length && norm(h.name) === want).sort((a, b) => b.rank - a.rank)[0]; if (x) return x;
    }
    // "Pepsi" is PepsiCo, not a bottler that stopped filing years ago
    if (!fit[0]?.tickers.length && /^[a-z]{5,}$/.test(want)) { const x = hits.filter((h) => h.tickers.length && norm(h.name).startsWith(want) && !norm(h.name).includes(' ') && norm(h.name).length - want.length <= 3).sort((a, b) => b.rank - a.rank)[0]; if (x) return x; }
    if (fit.length) { const got = { ...fit[0], shared: !fit[0].tickers.length && fit.length > 1 ? fit.length : 0 }; if (got.tickers.length && got.n === want) return got; spare = !spare || got.tickers.length && !spare.tickers.length ? got : spare; }
  }
  return spare;
}
const SKIP = new Set('quick ticker symbol before update tracker hello hi thanks kindly has have had did does do is are was were what when which who how many the a an on for of in by at to from and or its it latest most recent new any all sec edgar form filing filings filed file report reports annual quarterly current item items company securities exchange commission please check find list show tell me give us u.s q1 q2 q3 q4 fy fiscal year quarter i need if whether could can you with about cyber cybersecurity ceo cfo eps utc est edt order them identify rank compare confirm determine retrieve provide compliance tracking verify look lookup search return state cik lei latest'.split(' '));
export function namesIn(text) {
  const out = [...text.matchAll(/\(\s*(?:NYSE|NASDAQ|AMEX)?\s*:?\s*([A-Z]{1,5})\s*\)/g)].map((m) => m[1]).filter((x) => !SKIP.has(x.toLowerCase()));
  let run = []; const flush = () => { while (run.length && /^(?:of|and|&|the)$/i.test(run.at(-1))) run.pop(); if (run.length) out.push(run.join(' ')); run = []; };
  for (const w of text.split(/\s+/)) {
    const poss = /['’]s?$/.test(w.replace(/[?,.;:]+$/, '')), end = /[?,;:)]$|[a-z]\.$/.test(w) && !/^(?:Inc|Corp|Co|Ltd)\.$/.test(w), c = w.replace(/^[("'“]+|[)"'”?,;:]+$/g, '').replace(/['’]s?$/, '').replace(/(?<!Inc|Corp|Co|Ltd|\.[A-Za-z])\.$/, '');
    const isForm = /^(?:10|8|20|6|40|13|11)-?[A-Z]{1,2}(?:\/A)?$/i.test(c) || new RegExp(`^${MRE}$`, 'i').test(c) || /^\d+$/.test(c);
    if (c && /^[A-Z0-9]/.test(c) && !isForm && !SKIP.has(c.toLowerCase())) run.push(c); else if (run.length && /^(?:of|and|&)$/i.test(c)) run.push(c); else flush();
    if (poss || end) flush();
  }
  flush(); return [...new Set(out)].slice(0, 4);
}

const rowsOf = (r) => (r?.form || []).map((form, i) => ({ form, filed: r.filingDate[i], period: r.reportDate[i] || null, accepted: r.acceptanceDateTime[i], items: String(r.items?.[i] || '').split(',').filter(Boolean), accn: r.accessionNumber[i], doc: r.primaryDocument?.[i] || '' }));
const urlOf = (cik, f) => `https://www.sec.gov/Archives/edgar/data/${+cik}/${f.accn.replace(/-/g, '')}/${f.doc || `${f.accn}-index.htm`}`;
// fiscal quarter and year of a period end, from the company's own year end
export function fiscalOf(end, fye, shift = 0) {
  const y = +end.slice(0, 4), m = +end.slice(5, 7), d = +end.slice(8, 10), fm = +String(fye || '1231').slice(0, 2), mm = d <= 7 ? (m === 1 ? 12 : m - 1) : m, yy = d <= 7 && m === 1 ? y - 1 : y; // a 52/53-week year can end a few days into the next month
  const left = (fm - mm + 12) % 12; return { q: 4 - Math.round(left / 3), y: (mm > fm ? yy + 1 : yy) + shift };
}
const money = (v, unit) => { if (/shares/.test(unit)) return `USD ${v < 0 ? '-' : ''}${Math.abs(v).toFixed(2)}`; const a = Math.abs(v), s = a >= 1e12 ? `${(a / 1e12).toFixed(2)} trillion` : a >= 1e9 ? `${(a / 1e9).toFixed(a >= 1e11 ? 1 : 2)} billion` : a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)} million` : a.toLocaleString('en-US'); return `${unit === 'USD' ? 'USD' : unit} ${v < 0 ? '-' : ''}${s}`; };
const span = (r) => (r.start ? Math.round((Date.parse(r.end) - Date.parse(r.start)) / 864e5) : 0);

async function figures(cik, f, topics, { fetcher } = {}) {
  const need = [...new Set([...topics, ...(topics.some((t) => ['gross', 'operating', 'net'].includes(t)) ? ['revenue'] : []), ...(topics.includes('gross') ? ['cost'] : [])])].slice(0, 7), got = {}, annual = /^(?:10-K|20-F|40-F)/.test(f.form);
  await Promise.all(need.map(async (k) => {
    for (const tag of TAGS[k][2]) {
      const c = await get(`${DATA}/api/xbrl/companyconcept/CIK${String(cik).padStart(10, '0')}/us-gaap/${tag}.json`, fetcher); if (!c?.units) continue;
      const unit = Object.keys(c.units).find((u) => /^USD/.test(u)) || Object.keys(c.units)[0], rows = c.units[unit].filter((r) => r.accn === f.accn), end = rows.map((r) => r.end).filter((e) => !f.period || Math.abs(Date.parse(e) - Date.parse(f.period)) < 8 * 864e5).sort().at(-1); if (!end) continue;
      const here = rows.filter((r) => r.end === end), fits = (r) => !r.start || (annual ? span(r) > 300 : span(r) < 120), now = here.find(fits) || here[0]; if (!now) continue;
      const back = !now.start ? rows.filter((r) => r.end < end).sort((x, y) => (x.end < y.end ? 1 : -1))[0] : rows.find((r) => r !== now && (Math.abs(span(r) - span(now)) < 12 && Math.abs(Date.parse(now.end) - Date.parse(r.end) - 364.5 * 864e5) < 12 * 864e5));
      got[k] = { value: now.val, unit, start: now.start || null, end, days: span(now), before: back ? back.val : null, before_end: back?.end || null, tag }; return;
    }
  }));
  if (got.revenue && !got.gross && got.cost && got.cost.days === got.revenue.days) got.gross = { ...got.cost, value: got.revenue.value - got.cost.value, before: got.revenue.before != null && got.cost.before != null ? got.revenue.before - got.cost.before : null, worked: true };
  if (!topics.includes('cost')) delete got.cost;
  return got;
}
function sayFigures(g, topics, f) {
  const out = [], rev = g.revenue, pct = (a, b) => `${(a / b * 100).toFixed(1)}%`;
  for (const k of ['revenue', 'gross', 'operating', 'net', 'eps', 'cfo', 'capex', 'rnd', 'buyback', 'dividends', 'cash', 'debt', 'inventory', 'assets', 'liabilities', 'equity']) {
    const x = g[k]; if (!x) continue; const same = rev && k !== 'revenue' && ['gross', 'operating', 'net'].includes(k) && rev.days === x.days && rev.value > 0;
    const len = x.days && ((/^10-Q/.test(f.form) && x.days > 120) || (/^10-K/.test(f.form) && x.days < 300)) ? ` (${Math.round(x.days / 30.4)} months to ${day(x.end)})` : '';
    out.push(`${TAGS[k][1]} ${money(x.value, x.unit)}${len}${same ? `, ${k === 'gross' ? 'a gross' : k === 'operating' ? 'an operating' : 'a net'} margin of ${pct(x.value, rev.value)}${x.before != null && rev.before ? ` against ${pct(x.before, rev.before)}` : ''}` : x.before != null ? ` against ${money(x.before, x.unit)}` : ''}${x.before != null && x.before_end ? ` ${x.days ? 'a year earlier' : `at ${day(x.before_end)}`}` : ''}`);
  }
  const miss = topics.filter((k) => !g[k] && !(k === 'operating' && g.gross) && !(k === 'gross' && g.operating)).map((k) => TAGS[k][1]);
  return { say: out.length ? ` It reported ${out.join('; ')}.` : '', miss: miss.length ? ` Not tagged in this filing's data, so not stated here: ${miss.join(', ')}.` : '' };
}

const blank = { entity: null, filing_count: null, filings: [], urls: [], filed: null, latest_filed_on: null, accepted_at: null, form: null, checked_at: null };
const formName = (x) => (/^(?:3|4|5|144)(?:\/A)?$/.test(x) ? `Form ${x}` : x), label = (f) => `${formName(f.form)}${f.period && /^(?:10-|20-F|40-F|NT)/.test(f.form) ? ` for the ${/^(?:10-K|20-F|40-F|NT 10-K)/.test(f.form) ? 'year' : 'quarter'} ended ${day(f.period)}` : ''}${f.items.length ? ` (${f.items.filter((i) => ITEMS[i]).map((i) => `item ${i}, ${ITEMS[i]}`).join('; ')})` : ''}, filed ${day(f.filed)}`;

// every company that reported a material cyber incident (or another 8-K item) in a period
async function acrossMarket(a, { fetcher, now }) {
  const item = a.items[0], from = a.from || iso(new Date(now.getTime() - 90 * 864e5)), to = a.to || a.today, seen = new Map(); let total = 0, page = 0;
  for (; page < 5; page++) { const r = await get(`${SEARCH}?q=${encodeURIComponent(`"Item ${item}"`)}&forms=8-K&dateRange=custom&startdt=${from}&enddt=${to}${page ? `&from=${page * 100}` : ''}`, fetcher); if (!r?.hits) throw new Error('SEC search did not answer'); total = r.hits.total?.value || 0; for (const h of r.hits.hits) { const s = h._source; if ((s.items || []).includes(item) && !seen.has(s.adsh)) seen.set(s.adsh, { form: s.form, filed: s.file_date, company: String(s.display_names?.[0] || '').replace(/\s*\(CIK[^)]*\)/, '').replace(/\s+/g, ' ').trim(), cik: s.ciks?.[0], accn: s.adsh, doc: h._id.split(':')[1], items: s.items }); } if (r.hits.hits.length < 100 || (page + 1) * 100 >= total) break; }
  const list = [...seen.values()].sort((x, y) => (x.filed < y.filed ? 1 : -1)), firms = new Set(list.map((x) => x.cik)), cut = page >= 5;
  return { ...blank, entity: 'all SEC filers', filing_count: cut ? null : list.length, filed: list.length > 0, form: '8-K', latest_filed_on: list[0]?.filed || null, filings: list.slice(0, 40).map((x) => `${x.company}: ${x.form}, item ${item}, filed ${day(x.filed)}`), urls: list.slice(0, 40).map((x) => urlOf(x.cik, x)), status: list.length ? 'found' : 'none_listed',
    answer: `${cut ? 'At least ' : ''}${list.length} 8-K filing${list.length === 1 ? '' : 's'} by ${firms.size} compan${firms.size === 1 ? 'y' : 'ies'} reported item ${item} (${ITEMS[item]}) between ${day(from)} and ${day(to)}${list.length ? `. Newest: ${list.slice(0, 6).map((x) => `${x.company}${/\/A$/.test(x.form) ? ' (amendment)' : ''}, ${day(x.filed)}`).join('; ')}` : ''}.${item === '1.05' ? ' Item 1.05 covers only incidents a company judged material; one reported under item 8.01 is not counted here.' : ''} Source: SEC EDGAR search.` };
}

const ORDERS = /\b(?:order|rank|sort|first|earliest|earlier|later|last|before|compare|both|each|which|who|respectively)\b/i;
async function companiesIn(q, text, fetcher) {
  const e = String(q.entity || '').trim(), src = `${e} ${e && text.includes(e) ? '' : text}`, ciks = [...new Set([...`${e} ${text}`.matchAll(/\bCIK[\s:#]*0*(\d{3,10})\b/gi)].map((m) => m[1]))]; if (ciks.length > 1) return ciks.slice(0, 6);
  if (ciks.length || !ORDERS.test(text)) return null;
  if (e) { const parts = e.split(/\s*(?:,|;|\/|\bvs\.?|\bversus\b|\band\b|\bor\b)\s*/i).reduce((o, x) => { if (/^(?:inc|corp|co|ltd|llc|plc|lp|n\.?v|s\.?a)\.?$/i.test(x) && o.length) o[o.length - 1] += `, ${x}`; else if (x) o.push(x); return o; }, []); if (parts.length < 2 || await findCompany(e, { fetcher })) return null; const got = await Promise.all(parts.slice(0, 6).map((x) => findCompany(x, { fetcher }))); return got.every(Boolean) ? parts.slice(0, 6) : null; }
  const names = namesIn(src); if (names.length < 2 || !/\b(?:or|and|vs\.?|versus)\b/i.test(text)) return null;
  const got = await Promise.all(names.map((x) => findCompany(x, { fetcher }))), ok = names.filter((x, i) => got[i]?.tickers?.length && got.findIndex((g) => g?.cik === got[i].cik) === i); return ok.length > 1 ? ok : null;
}
async function compareFilers(list, q, a, { fetcher, now }) {
  const rows = await Promise.all(list.map((x) => answerFiling({ ...q, entity: /^\d+$/.test(x) ? `CIK ${x}` : x, ticker: undefined }, { fetcher, now, several: true }))), hit = rows.filter((r) => r.filed && r.accepted_at).sort((x, y) => (x.accepted_at < y.accepted_at ? -1 : 1)), none = rows.filter((r) => !hit.includes(r)), acc = /\baccession\b/i.test(a.text);
  const line = (r, i) => `${i + 1}. ${r.entity}: ${r.filings[0].replace(/, filed .*/, '')}, filed ${day(r.latest_filed_on)}, accepted ${eastern(r.accepted_at)}${acc ? `, accession number ${r.accession_number}` : ''}`;
  return { ...blank, entity: rows.map((r) => r.entity).join('; '), filing_count: hit.length, filed: none.length ? (hit.length ? null : false) : true, form: hit[0]?.form || null, latest_filed_on: hit.at(-1)?.latest_filed_on || null, filings: hit.map((r) => `${r.entity}: ${r.filings[0]}`), urls: hit.map((r) => r.urls[0]), status: hit.length ? 'found' : 'none_listed',
    answer: `${hit.length > 1 ? `${hit[0].entity} filed first. In order of acceptance by EDGAR: ` : ''}${hit.map(line).join('; ')}${hit.length ? '.' : ''}${none.map((r) => ` ${r.entity || 'One company'}: ${r.answer}`).join('')}`.trim() };
}

export async function answerFiling(q = {}, { fetcher, now = new Date(), several = false } = {}) {
  const a = readAsk(q, now), checked_at = now.toISOString().replace(/\.\d+Z$/, 'Z'), end = (o) => ({ ...blank, ...o, checked_at });
  if (a.other) return end({ entity: String(q.entity || '').trim() || null, status: 'other_regulator', answer: `Not answered: this asks about a filing with ${a.other}, and this check reads only the US SEC's EDGAR record. Nothing is said here about whether it was filed.` });
  if (a.said === 'future') return end({ entity: String(q.entity || '').trim() || null, status: 'future_period', answer: `The period asked about starts on ${day(a.from)}, after today (${day(a.today)}), so no filing can be on record yet.` });
  if (a.market && a.items.length) return end(await acrossMarket(a, { fetcher, now }));
  // several companies in one question: each is looked up on its own, then put in order
  if (!a.market && !several) { const list = await companiesIn(q, a.text, fetcher); if (list) return end(await compareFilers(list, q, a, { fetcher, now })); }
  let co = null; const tried = [], given = [...new Set([...a.text.matchAll(/\bCIK[\s:#]*0*(\d{3,10})\b/gi)].map((m) => m[1]))];
  for (const n of [q.entity, q.ticker, ...given.slice(0, 1), ...namesIn(a.text)].filter((x) => x && !/^(?:n\/?a|none|unknown|null)$/i.test(String(x).trim())).slice(0, 5)) { tried.push(String(n).trim()); co = await findCompany(n, { fetcher }); if (co) break; }
  if (!co) return end({ entity: tried[0] || null, status: tried.length ? 'company_not_found' : 'company_missing', answer: tried.length ? `No company matching "${tried[0]}" is listed on SEC EDGAR, so its filings could not be checked. It may be private, or file with another regulator; give the ticker or SEC company number (CIK) if it is a US filer.` : 'The question names no company, ticker or SEC company number, so no filing was looked up.' });
  const s = await get(`${DATA}/submissions/CIK${String(co.cik).padStart(10, '0')}.json`, fetcher); if (!s) return end({ entity: co.name || tried[0], status: 'company_not_found', answer: `SEC EDGAR holds no filer record under company number ${co.cik}.` });
  const name = `${s.name}${s.tickers?.length ? ` (${s.tickers[0]})` : ''}`; let rows = rowsOf(s.filings?.recent), oldest = rows.at(-1)?.filed || a.today;
  // the SEC's own form names: an annual report by a foreign company is a 20-F or 40-F, and its quarterly news a 6-K
  let forms = a.forms.length ? [...a.forms] : a.fiscal ? (a.fiscal.q && a.fiscal.q < 4 ? ['10-Q'] : ['10-K']) : [], swapped = null; const has = (f) => rows.some((r) => r.form.replace(/\/A$/, '') === f);
  if (forms.includes('10-K') && !has('10-K')) { const f = ['20-F', '40-F'].find(has); if (f) { forms = forms.map((x) => (x === '10-K' ? f : x)); swapped = `${s.name} files its annual report on Form ${f}, not 10-K.`; } }
  if (forms.includes('10-Q') && !has('10-Q') && has('6-K')) { forms = forms.map((x) => (x === '10-Q' ? '6-K' : x)); swapped = `${s.name} is a foreign filer and files no 10-Q; its interim reports come on Form 6-K.`; }
  const isForm = (r) => !forms.length || forms.some((f) => (f === '424B' ? r.form.startsWith('424B') : f.startsWith('SCHEDULE') ? r.form.replace(/^SC /, 'SCHEDULE ').replace(/\/A$/, '') === f : r.form.replace(/\/A$/, '') === f)), isItem = (r) => !a.items.length || a.items.some((i) => r.items.includes(i));
  // a year ending in January to May is named after either calendar year; the company's own filings say which
  let shift = 0; const fm = +String(s.fiscalYearEnd || '1231').slice(0, 2);
  if (fm <= 5 && (a.fiscal || forms.some((f) => /^10-/.test(f)))) { const c = await get(`${DATA}/api/xbrl/companyconcept/CIK${String(co.cik).padStart(10, '0')}/us-gaap/Assets.json`, fetcher).catch(() => null), own = (c?.units?.USD || []).filter((r) => r.fp === 'FY' && r.form === '10-K' && Date.parse(r.filed) - Date.parse(r.end) < 150 * 864e5).at(-1); if (own) shift = own.fy - fiscalOf(own.end, s.fiscalYearEnd).y; if (Math.abs(shift) > 1) shift = 0; }
  // a quarter asked of forms that cover no period (insider reports, 8-K) is the three months in which they were filed
  if (a.fiscal?.q && a.from && forms.length && !forms.some((f) => /^(?:10-|20-F|40-F|6-K|NT|13F)/.test(f))) a.fiscal = null;
  if (a.fiscal?.q && !a.from && forms.length && !forms.some((f) => /^(?:10-|20-F|40-F|6-K|NT|13F)/.test(f))) { const e = a.ownYear ? fm : 12, back = (y) => { const k = (y - (a.ownYear ? shift : 0)) * 12 + e - 1 - (4 - a.fiscal.q) * 3, d = (x) => [Math.floor(x / 12), x % 12], [y1, m1] = d(k - 2), [y2, m2] = d(k); return [`${y1}-${p2(m1 + 1)}-01`, `${y2}-${p2(m2 + 1)}-${last(y2, m2)}`]; }; let y = a.fiscal.y || +a.today.slice(0, 4) + 1, r = back(y); while (!a.fiscal.y && r[0] > a.today) r = back(--y); [a.from, a.to] = r; if (a.from > a.today) return end({ entity: name, status: 'future_period', answer: `The period asked about starts on ${day(a.from)}, after today (${day(a.today)}), so no filing can be on record yet.` }); if (a.to > a.today) a.to = a.today; a.fiscal = null; }
  const inFiscal = (r) => { if (!a.fiscal) return true; if (/^13F/.test(r.form)) { const q = Math.ceil(+String(r.period).slice(5, 7) / 3); return (!a.fiscal.q || q === a.fiscal.q) && (!a.fiscal.y || +String(r.period).slice(0, 4) === a.fiscal.y); } if (a.fiscal.y && !/^(?:10-|20-F|40-F|6-K|NT)/.test(r.form)) return +r.filed.slice(0, 4) === a.fiscal.y; if (!r.period || !/^(?:10-|20-F|40-F|6-K|NT)/.test(r.form)) return true; const f = fiscalOf(r.period, s.fiscalYearEnd, shift); return (!a.fiscal.q || /^(?:10-K|20-F)/.test(r.form) ? a.fiscal.q == null || a.fiscal.q === 4 : f.q === a.fiscal.q) && (!a.fiscal.y || f.y === a.fiscal.y); };
  const wanted = (r) => isForm(r) && isItem(r) && inFiscal(r) && (!a.ended || !!r.period && (Math.abs(Date.parse(r.period) - Date.parse(a.ended)) < 8 * 864e5 || a.inMonth && r.period.slice(0, 7) === a.ended.slice(0, 7))) && (!a.from || r.filed >= a.from) && (!a.to || r.filed <= a.to), start = a.from || a.ended || (a.fiscal?.y ? `${a.fiscal.y - 1}-06-01` : a.to);
  if (start && start < oldest) for (const f of (s.filings.files || []).filter((x) => x.filingTo >= start && (!a.to || x.filingFrom <= a.to)).slice(0, 4)) { rows = rows.concat(rowsOf(await get(`${DATA}/submissions/${f.name}`, fetcher))); oldest = f.filingFrom; }
  rows.sort((x, y) => (x.accepted < y.accepted ? 1 : -1));
  const hits = rows.filter(wanted), asked = `${forms.length ? forms.map(formName).join(' or ') : 'filing'}${a.items.length ? ` with item ${a.items.map((i) => `${i} (${ITEMS[i]})`).join(' or ')}` : ''}`, when = `${a.ended ? (a.inMonth ? ` for a period that ended in ${day(a.ended).replace(/^\d+ /, '')}` : ` for the period ended ${day(a.ended)}`) : ''}${a.fiscal ? ` for ${a.fiscal.q ? `fiscal Q${a.fiscal.q}${a.fiscal.y ? ' ' : ''}` : 'fiscal '}${a.fiscal.y || ''}` : ''}${a.around ? ` within 7 days of ${day(a.around)}` : a.from && a.to ? (a.from === a.to ? ` on ${day(a.from)}` : ` between ${day(a.from)} and ${day(a.to)}`) : a.from ? ` since ${day(a.from)}` : a.to ? ` by ${day(a.to)}` : ''}`;
  const scope = a.items.includes('1.05') ? ' Item 1.05 has existed since December 2023 and covers only incidents the company judged material; one reported under item 8.01, or not reported, would not show here.' : '';
  if (!hits.length) {
    const near = rows.find((r) => !/\/A$/.test(r.form) && isForm(r) && isItem(r) && (!a.to || r.filed <= a.to)), nt = rows.find((r) => forms.some((f) => r.form === `NT ${f}`) && (!near || r.filed > near.filed));
    // one name, several filers and no ticker to settle it: "no" could be about the wrong one
    if (co.shared && !near) return end({ entity: s.name, status: 'company_unclear', answer: `Not settled: ${co.shared} filers on SEC EDGAR share the name "${tried.at(-1)}" and none of those found is a listed company, so a "no" here could be about the wrong one. The ticker or SEC company number (CIK) would settle it.` });
    return end({ entity: name, filing_count: 0, filed: false, form: forms[0] || null, latest_filed_on: near?.filed || null, status: 'none_listed', answer: `No: SEC EDGAR lists no ${asked} by ${name}${when}, checked ${eastern(checked_at)}.${near ? ` The latest it has filed${a.to ? ' by then' : ''} is the ${label(near)}.` : ''}${nt ? ` It filed a late-filing notice (${nt.form}) on ${day(nt.filed)}.` : ''}${swapped ? ` ${swapped}` : ''}${scope}`, ...(near ? { related: urlOf(co.cik, near) } : {}) });
  }
  const many = hits.length > 1 && (a.many || !!a.from || !/^(?:10-|20-F|40-F)/.test(hits[0].form) && !/\b(?:latest|last|most\s+recent|newest)\b/i.test(a.text)), main = many ? hits[0] : hits.find((r) => !/\/A$/.test(r.form)) || hits[0], periodic = /^(?:10-K|10-Q|20-F|40-F)/.test(main.form), f = periodic && main.period ? fiscalOf(main.period, s.fiscalYearEnd, shift) : null, tp = a.topics.filter((k) => !(k === 'net' && a.topics.includes('eps') && !/\bnet\b/i.test(a.text)));
  const wantFig = periodic && (tp.length || /\b(?:disclos|report(?:ed)?\b.*\b(?:figures|numbers|results)|what\s+(?:did|does)\s+it\s+(?:say|show|report)|contents?|key\s+(?:figures|numbers)|highlights|summar)/i.test(a.text)), ft = tp.length ? tp : ['revenue', 'operating', 'net', 'eps'];
  let fig = { say: '', miss: '' }, figs = null; if (wantFig) try { figs = await figures(co.cik, main, ft, { fetcher }); fig = sayFigures(figs, ft, main); } catch { fig.miss = ' The SEC\'s figures feed did not answer, so no figure is stated.'; }
  // revenue asked for one part of the business: the feed read here holds company totals only, so the part is named as missing
  const part = periodic && (/\b(AWS|Azure|(?:Google\s+)?Cloud|Services|iPhone|Mac|iPad|Wearables|Advertising|Data\s+Cent(?:er|re)|Gaming|Automotive|Energy|Subscription|Search|YouTube|Devices|Reality\s+Labs)\s+(?:(?:segment|division|business|unit|product)(?:'s)?\s+)?(?:revenues?|sales|net\s+sales|income|growth)\b/i.exec(a.text) || /\b(?:revenues?|sales)\s+(?:streams?|by\s+(?:segment|product|region|category)|breakdown|split|mix)\b/i.exec(a.text)); if (part) fig.miss += ` ${fig.say ? 'That is the whole company. ' : ''}${part[1] ? `${part[1]} revenue on its own` : 'The split of revenue by product or segment'} is not in the SEC feed of company totals read here, so it is not stated; it is in the segment note of the filing: ${urlOf(co.cik, main)}`;
  if (tp.length && !periodic) fig.miss = ` The figures inside this ${main.form} are not tagged data, so none is stated; they are in the linked filing.`;
  const ntFor = periodic && !many && main.period ? rows.find((r) => r.form === `NT ${main.form}` && r.filed <= main.filed && r.filed > main.period && Date.parse(main.filed) - Date.parse(r.filed) < 40 * 864e5) : null;
  const amend = hits.find((r) => /\/A$/.test(r.form) && r.form.startsWith(main.form) && r.period === main.period && r !== main), prose = /\b(?:risk\s+factors?|guidance|outlook|litigation|legal\s+proceedings|supply\s+chain|strategy|commentary|MD&A)\b/i.exec(a.text);
  // is it behind? The next report falls due 45 days after a quarter ends, 90 after a year (the longest limits)
  let due = '', later = null; if (a.upToDate && periodic && main.period) { const newest = rows.filter((r) => /^10-[KQ]$/.test(r.form) && r.period && r.filed <= (a.to || a.today)).sort((x, y) => (x.period < y.period ? 1 : -1))[0], top = newest && newest.period > main.period ? newest : main, tf = fiscalOf(top.period, s.fiscalYearEnd, shift); later = top === main ? null : top; const e = new Date(`${top.period}T00:00:00Z`), y = e.getUTCFullYear(), k = e.getUTCMonth() + 3, end2 = `${y + Math.floor(k / 12)}-${p2(k % 12 + 1)}-${last(y + Math.floor(k / 12), k % 12)}`, annual2 = /^10-Q/.test(top.form) && tf?.q === 3, lim = iso(new Date(Date.parse(end2) + (annual2 ? 90 : 45) * 864e5)), on = a.to || a.today; if (/^10-/.test(main.form)) due = on <= lim ? `CURRENT as of ${day(on)}: its next periodic report, for the period ended ${day(end2)}, is not overdue on that date. ` : `BEHIND as of ${day(on)}: the report for the period ended ${day(end2)} was due by ${day(lim)} at the latest and is not listed. `; }
  // "is it up to date" is answered with both reports, the annual and the quarterly, each with its number
  let both = ''; if (due) { const yr = /^10-K/.test(main.form) ? null : rows.find((r) => r.form === '10-K' && r.filed <= (a.to || a.today)); both = ` CIK ${String(co.cik).padStart(10, '0')}. Accession number ${main.accn}.${yr ? ` Its latest annual report is the 10-K for the year ended ${day(yr.period)}, filed ${day(yr.filed)}, accession number ${yr.accn}.` : ''}${later ? ` Its newest periodic report is the ${label(later)}, accession number ${later.accn}.` : ''}`; }
  const repAsk = !!a.around || /\b(?:report(?:ing)?\s*(?:period|date)|period\s+(?:end|of\s+report)|event\s+date)/i.test(a.text), lagAsk = /\bhow\s+(?:long|soon|many\s+days)\s+(?:after|did\s+it\s+take)|\bdays\s+after\b|\b(?:lag|delay|gap)\b|\bhow\s+quickly\b/i.test(a.text);
  const answer = `${due}${many ? `${name} has ${hits.length} ${forms.length === 1 ? `${formName(forms[0])} ` : ''}filing${hits.length === 1 ? '' : 's'}${a.items.length ? ` with item ${a.items.map((i) => `${i} (${ITEMS[i]})`).join(' or ')}` : ''} on SEC EDGAR${when}. The newest is` : `${/^\s*(?:when|what|on\s+what|how|show|give|list|return|get|find|check|retrieve)\b/i.test(a.text) ? '' : 'Yes: '}${name} filed`} its ${label(main).replace(/, filed .*/, '')}${f && !many ? ` (fiscal ${/^10-Q/.test(main.form) ? `Q${f.q} ` : ''}${f.y})` : ''}${many ? ',' : ''} on ${wday(main.filed, a.text)}${day(main.filed)}, accepted by EDGAR on ${eastern(main.accepted)}${main.filed > iso(new Date(new Date(main.accepted).getTime() - 5 * 36e5)) ? '; filings accepted after 17:30 Eastern carry the next business day as their filing date' : ''}.${both || ((/\bCIK\b/.test(a.text) ? ` CIK ${String(co.cik).padStart(10, '0')}.` : '') + (/\baccession\b/i.test(a.text) ? ` Accession number ${main.accn}.` : ''))}${repAsk && main.period ? (periodic ? ` Period of report: ${day(main.period)}.` : ` Its report date (the date of the event it reports) is ${day(main.period)}; its filing date (the day it reached EDGAR) is ${day(main.filed)}.`) : ''}${lagAsk && periodic && main.period ? ` That is ${Math.round((Date.parse(main.filed) - Date.parse(main.period)) / 864e5)} days after the period closed.` : ''}${ntFor ? ` A late-filing notice (${ntFor.form}) for it was filed on ${day(ntFor.filed)}, so it came after its due date.` : ''}${fig.say}${fig.miss}${amend && !many ? ` An amendment (${amend.form}) followed on ${day(amend.filed)}.` : ''}${many && hits.length > 1 ? ` Before it: ${hits.filter((r) => r !== main).slice(0, 4).map((r) => `${label(r)}${repAsk && r.period && !/^(?:10-|20-F|40-F|NT)/.test(r.form) ? `, report date ${day(r.period)}` : ''}${/\baccession\b/i.test(a.text) ? `, accession number ${r.accn}` : ''}`).join('; ')}${hits.length > 5 ? `; and ${hits.length - 5} more` : ''}.` : ''}${/\b(?:url|link|address of the (?:filing|document))s?\b/i.test(a.text) ? ` Documents: ${(many ? hits.slice(0, 5) : [main]).map((r) => urlOf(co.cik, r)).join(' ; ')}` : ''}${prose ? ` What the text says about ${prose[0].toLowerCase()} is not read here; it is in the linked filing.` : ''}${swapped ? ` ${swapped}` : ''}${scope}`.replace(/\s+/g, ' ');
  return end({ entity: name, filing_count: many ? hits.length : 1, filed: true, form: main.form, accession_number: main.accn, latest_filed_on: main.filed, accepted_at: main.accepted.replace(/\.\d+Z$/, 'Z'), period_end: main.period, filings: (many ? hits.slice(0, 20) : [main, ...(amend ? [amend] : [])]).map((r) => label(r)), urls: (many ? hits.slice(0, 20) : [main, ...(amend ? [amend] : [])]).map((r) => urlOf(co.cik, r)), status: 'found', ...(figs && Object.keys(figs).length ? { figures: Object.fromEntries(Object.entries(figs).map(([k, x]) => [TAGS[k][1], { value: x.value, unit: x.unit, period_end: x.end, year_earlier: x.before }])) } : {}), answer });
}
