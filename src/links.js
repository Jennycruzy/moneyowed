// Who an organisation buys from and sells to, read from the Australian federal contract register (AusTender,
// Department of Finance, CC BY 3.0 AU). Every link is a published contract notice: buyer, supplier, ABN, value in
// AUD, dates and the notice number, with a link to the record. Nothing is estimated and no language model is used.
// A notice that was amended counts once, at its latest published value.
import { compareQuotes } from './quotes.js';
import { awardIn, checkOrder, checkStated, splitOrders } from './pocheck.js';
import fs from 'node:fs';
import path from 'node:path';

export const SOURCE = { name: 'AusTender contract notices (OCDS API), Department of Finance', licence: 'CC BY 3.0 AU', url: 'https://api.tenders.gov.au' };
export const noticeUrl = (cn) => `https://api.tenders.gov.au/ocds/findById/${encodeURIComponent(cn)}`;

const DROP = new Set(['pty', 'ltd', 'limited', 'inc', 'incorporated', 'the', 'p', 'l']);
export const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !DROP.has(w)).join(' ');
const r2 = (n) => Math.round(n * 100) / 100;
export const aud = (n) => `AUD ${Number(n).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Everyday names for the register's legal names.
const ALIASES = {
  'australia post': 'australian postal corporation', auspost: 'australian postal corporation',
  nab: 'national australia bank', anz: 'australia new zealand banking', 'anz bank': 'australia new zealand banking', 'anz banking group': 'australia new zealand banking', 'anz group': 'australia new zealand banking', aws: 'amazon web services', 'amazon web services aws': 'amazon web services',
  'home affairs': 'department of home affairs', ato: 'australian taxation office', defence: 'department of defence',
  dfat: 'department of foreign affairs and trade', asic: 'australian securities and investments commission',
  csiro: 'commonwealth scientific and industrial research organisation', abs: 'australian bureau of statistics',
  cba: 'commonwealth bank of australia', commbank: 'commonwealth bank of australia',
};

// Published lists that name who relies on a provider (AWS customer stories, Australia Post partners, Port of
// Melbourne tenants). Each file names the organisation, the relation in the publisher's terms, and its source.
const HUB_NAMES = {
  'amazon web services': ['amazon web services', 'aws', 'aws sydney', 'amazon web services sydney', 'aws australia', 'amazon web services australia', 'aws ap southeast 2', 'aws sydney region'],
  'australia post': ['australia post', 'auspost', 'australian postal corporation'],
  'port of melbourne': ['port of melbourne', 'pom', 'melbourne port'],
};
export function loadDocuments(dirs) {
  const lists = [];
  for (const dir of [].concat(dirs)) {
    if (!dir || !fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (j.kind === 'company_links' && Array.isArray(j.links)) lists.companies = companyNames(j);
        else if (j.organisation && Array.isArray(j.links) && j.source_url) lists.push({ ...j, norms: HUB_NAMES[norm(j.organisation)] || [norm(j.organisation)] });
      } catch { /* an unreadable list is left out */ }
    }
  }
  return lists;
}

// Links between companies, each a sentence one side, its owner or a news outlet published (links/companies.json).
function companyNames(j) {
  const names = new Map();
  for (const l of j.links) for (const n of [l.buyer, l.supplier]) if (!names.has(n)) names.set(n, new Set([norm(n), ...(j.names?.[n] || []).map(norm)]));
  return { ...j, byName: names };
}
export function companyLinks(co, asked, { direction = 'both', since = null, until = null } = {}) {
  const q = norm(asked);
  if (!q || !co) return null;
  const words = q.split(' ');
  let hit = [...co.byName].filter(([, ns]) => ns.has(q)).map(([n]) => n);
  if (!hit.length && words.length > 1) hit = [...co.byName].filter(([, ns]) => [...ns].some((n) => { const w = n.split(' '); return w.length > 1 && (words.every((k) => w.includes(k)) || w.every((k) => words.includes(k))); })).map(([n]) => n);
  if (hit.length !== 1) return null;
  const name = hit[0];
  // a link with no date on its page cannot be placed in a window, so a dated question leaves it out
  const rows = (mine, other) => co.links.filter((l) => l[mine] === name && ((!since && !until) || (l.published && inWindow(l, since, until))))
    .sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')))
    .map((l) => ({ counterpart: l[other], what: l.what, stopped: l.stopped || undefined, published: l.published, stated_value: l.stated_value || null, impact: l.impact ? { event: l.impact.event, stated: l.impact.text } : null, quote: l.quote, publisher: l.publisher, source_url: l.source_url }));
  const suppliers = direction === 'customers' ? [] : rows('buyer', 'supplier');
  const customers = direction === 'suppliers' ? [] : rows('supplier', 'buyer');
  return suppliers.length || customers.length ? { name, suppliers, customers, note: co.note, read_at: co.retrieved_at } : null;
}
// The one company held here that a dependency question names, when its wording fits no pattern above. A question about
// an order, invoice or approval is left to the order check.
export function companyNamed(co, question) {
  const t = String(question || '');
  if (!co || !/\b(?:suppl(?:y|ies|ier|iers)|vendors?|providers?|partners?|depend\w*|rel(?:y|ies|iant)|expos\w+|affected|disrupted|hit\s+by|caught\s+up|breach\w*|hack\w*|cyber\s*attack\w*|knock-on|downstream|upstream)\b/i.test(t)) return null;
  if (/\b(?:invoices?|purchase\s+orders?|orders?\s+(?:number|no|#)|PO|approv\w+|budget|receipts?|goods\s+received|payments?|pay)\b/i.test(t)) return null;
  const n = ` ${norm(t.replace(/['’]s?\b/g, ' '))} `;
  // a one-word name such as Bonds or Toll counts only when it is written as a name
  const capital = new Set((t.match(/\b[A-Za-z0-9][\w.+-]*/g) || []).filter((w) => /[A-Z]/.test(w)).map((w) => norm(w.replace(/['’]s?$/, ''))));
  const hit = [...co.byName].filter(([, ns]) => [...ns].some((x) => n.includes(` ${x} `) && (x.includes(' ') || capital.has(x)))).map(([k]) => k);
  if (hit.length === 1) return { name: hit[0], link: null };
  if (hit.length !== 2) return null;
  const link = co.links.find((l) => hit.includes(l.buyer) && hit.includes(l.supplier));
  return link ? { name: link.buyer, link } : { name: co.links.some((l) => l.buyer === hit[0]) ? hit[0] : hit[1], link: null, unlinked: hit };
}
function companySentences(c) {
  const one = (x) => `${x.counterpart} (${x.what}${x.stated_value ? `, ${x.stated_value}` : ''}; ${x.published ? x.published.slice(0, 4) : 'undated page'})`;
  const some = (list) => `${list.slice(0, 6).map(one).join(', ')}${list.length > 6 ? ` and ${list.length - 6} more in the list` : ''}`;
  const out = [];
  const gone = c.customers.filter((x) => x.stopped).length;
  if (c.suppliers.length) out.push(`${c.name} is supplied by ${c.suppliers.length} named ${c.suppliers.length === 1 ? 'company' : 'companies, newest first'}: ${some(c.suppliers)}`);
  if (c.customers.length) out.push(`${c.name} supplies ${c.customers.length} named ${c.customers.length === 1 ? 'company' : 'companies'}${gone ? ` (${gone} of them ${gone === 1 ? 'says it has' : 'say they have'} stopped using it)` : ''}: ${some(c.customers)}`);
  const hurt = [...c.suppliers, ...c.customers].filter((x) => x.impact);
  for (const event of new Set(hurt.map((x) => x.impact.event))) {
    const said = hurt.filter((x) => x.impact.event === event).map((x) => x.impact.stated);
    out.push(`Effects stated by the companies (${event}${said.length > 6 ? `, ${said.length} companies` : ''}): ${said.slice(0, 6).join('; ')}${said.length > 6 ? `; and ${said.length - 6} more in the list` : ''}`);
  }
  return out;
}

function disclosed(lists, asked, lim) {
  const q = norm(asked);
  if (!q || !lists?.length) return null;
  const read = (l) => (l.as_at ? `as at ${l.as_at}` : `read ${String(l.retrieved_at || '').slice(0, 10)}`);
  const row = (l, x) => ({ counterpart: x.counterpart, relation: l.relation, detail: [x.where, x.use, x.detail].filter(Boolean).join(': ') || null, published: x.published || null, source_url: x.source_url || l.source_url, page: x.page || undefined });
  const relies_on_it = lists.filter((l) => l.norms.includes(q)).map((l) => ({ source: l.source_title, source_url: l.source_url, relation: l.relation, dated: read(l), note: l.note || null, count: l.links.length, list: [...l.links].sort((x, y) => String(y.published || '').localeCompare(String(x.published || ''))).slice(0, lim).map((x) => row(l, x)) }));
  const words = q.split(' ');
  const it_relies_on = [];
  for (const l of lists) for (const x of l.links) {
    const n = norm(x.counterpart); const w = new Set(n.split(' '));
    if (n === q || (words.length > 1 && words.every((k) => w.has(k))) || (words.length === 1 && q.length > 3 && w.has(q)) || norm(ALIASES[q] || '') === n) it_relies_on.push({ provider: l.organisation, named_as: x.counterpart, relation: l.relation, detail: [x.where, x.use, x.detail].filter(Boolean).join(': ') || null, published: x.published || null, dated: read(l), source_url: x.source_url || l.source_url, note: l.note || null });
  }
  return relies_on_it.length || it_relies_on.length ? { relies_on_it, it_relies_on } : null;
}

export function loadRegister(dir) {
  const byCn = new Map(); const months = [];
  let pulledAt = null;
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort() : [];
  for (const f of files) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    months.push(j.month);
    if (!pulledAt || j.pulled_at > pulledAt) pulledAt = j.pulled_at;
    for (const c of j.contracts || []) {
      if (!c.cn || !c.buyer || !c.supplier) continue;
      const prev = byCn.get(c.cn);
      if (!prev) byCn.set(c.cn, { ...c, amended: c.tag === 'contractAmendment', first_value_aud: c.value_aud });
      else if ((c.published || '') >= (prev.published || '')) byCn.set(c.cn, { ...c, amended: true, first_value_aud: prev.first_value_aud });
      else { prev.amended = true; prev.first_value_aud = c.value_aud; }
    }
  }
  return buildRegister([...byCn.values()], { months, pulledAt });
}

export function buildRegister(contracts, { months = [], pulledAt = null } = {}) {
  const buyers = new Map(), suppliers = new Map(), byCn = new Map();
  const add = (map, key, name, abn, c) => {
    let e = map.get(key);
    if (!e) { e = { key, names: new Map(), abn: abn || null, contracts: [] }; map.set(key, e); }
    e.names.set(name, (e.names.get(name) || 0) + 1);
    e.contracts.push(c);
  };
  for (const c of contracts) {
    byCn.set(String(c.cn).toUpperCase(), c);
    add(buyers, norm(c.buyer), c.buyer, c.buyer_abn, c);
    add(suppliers, c.supplier_abn ? `abn:${c.supplier_abn}` : `name:${norm(c.supplier)}`, c.supplier, c.supplier_abn, c);
  }
  for (const map of [buyers, suppliers]) for (const e of map.values()) {
    // the register's commonest spelling, passing over entries with notes typed into the name
    const plain = [...e.names.entries()].filter(([n]) => !/[*#]|\s{2,}/.test(n));
    e.name = (plain.length ? plain : [...e.names.entries()]).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0].replace(/\s+/g, ' ').trim();
    e.norms = [...e.names.keys()].map(norm);
  }
  const from = months.length ? months[0] : null, to = months.length ? months[months.length - 1] : null;
  return { byCn, buyers, suppliers, count: contracts.length, months, from, to, pulledAt, documents: [] };
}

// The entries of one side whose name matches what was asked: exact first, then every asked word present.
function find(map, asked) {
  let q = norm(asked);
  if (!q) return [];
  q = ALIASES[q] || q;
  const abn = /^\d{11}$/.test(String(asked).replace(/\s/g, '')) ? String(asked).replace(/\s/g, '') : null;
  const all = [...map.values()];
  if (abn) return all.filter((e) => e.abn === abn);
  const exact = all.filter((e) => e.norms.includes(q));
  if (exact.length) return exact;
  const words = q.split(' ');
  const hit = all.filter((e) => e.norms.some((n) => { const w = new Set(n.split(' ')); return words.every((x) => w.has(x)); }));
  if (hit.length) return hit;
  return words.length > 1 ? all.filter((e) => e.norms.some((n) => n.includes(q))) : [];
}

const inWindow = (c, since, until) => (!since || (c.published || '') >= since) && (!until || (c.published || '') < until);

function rollup(list, side) {
  const groups = new Map();
  for (const c of list) {
    const key = side === 'supplier' ? (c.supplier_abn ? `abn:${c.supplier_abn}` : `name:${norm(c.supplier)}`) : norm(c.buyer);
    let g = groups.get(key);
    if (!g) { g = { counterpart: side === 'supplier' ? c.supplier : c.buyer, abn: (side === 'supplier' ? c.supplier_abn : c.buyer_abn) || null, contracts: 0, total_aud: 0, latest: null, largest: null }; groups.set(key, g); }
    g.contracts += 1; g.total_aud += c.value_aud || 0;
    if (!g.latest || (c.published || '') > (g.latest.published || '')) g.latest = c;
    if (!g.largest || (c.value_aud || 0) > (g.largest.value_aud || 0)) g.largest = c;
  }
  const brief = (c) => ({ notice: c.cn, value_aud: c.value_aud, published: (c.published || '').slice(0, 10), start: (c.start || '').slice(0, 10) || null, end: (c.end || '').slice(0, 10) || null, for: c.desc, amended: !!c.amended, source_url: noticeUrl(c.cn) });
  return [...groups.values()].map((g) => ({ counterpart: g.counterpart, abn: g.abn, contracts: g.contracts, total_aud: r2(g.total_aud), largest: brief(g.largest), latest: brief(g.latest) }))
    .sort((a, b) => b.total_aud - a.total_aud);
}

// Months between the first and last held that are not on file: totals leave them out, so the answer says so.
export function missingMonths(months) {
  const have = new Set(months), out = [];
  if (!months.length) return out;
  let [y, m] = months[0].split('-').map(Number); const last = months[months.length - 1];
  for (let k = months[0]; k < last;) { m += 1; if (m > 12) { m = 1; y += 1; } k = `${y}-${String(m).padStart(2, '0')}`; if (k <= last && !have.has(k)) out.push(k); }
  return out;
}

// Who supplies this organisation (it is the buyer) and who buys from it (it is the supplier), with totals.
export function linksFor(reg, organisation, { direction = 'both', since = null, until = null, limit = 10 } = {}) {
  const asked = String(organisation || '').trim().slice(0, 200);
  const cover = { from: reg.from, to: reg.to, months_held: reg.months.length, months_missing: missingMonths(reg.months), contracts_in_register: reg.count, pulled_at: reg.pulledAt };
  if (!asked) return { organisation: null, found: false, answer: 'Name an organisation: a federal agency, or a company that supplies one.', suppliers: null, customers: null, coverage: cover, source: SOURCE };
  const lim = Math.max(1, Math.min(50, Number(limit) || 10));
  const side = (map, role) => {
    const hits = find(map, asked);
    if (!hits.length) return null;
    const list = hits.flatMap((e) => e.contracts).filter((c) => inWindow(c, since, until));
    const rows = rollup(list, role === 'buyer' ? 'supplier' : 'buyer');
    return { matched: hits.map((e) => ({ name: e.name, abn: e.abn })).slice(0, 8), matched_count: hits.length, contracts: list.length, total_aud: r2(list.reduce((s, c) => s + (c.value_aud || 0), 0)), counterparts: rows.length, top: rows.slice(0, lim) };
  };
  const suppliers = direction === 'customers' ? null : side(reg.buyers, 'buyer');
  const customers = direction === 'suppliers' ? null : side(reg.suppliers, 'supplier');
  const gaps = missingMonths(reg.months);
  const span = since || until ? `${since ? since.slice(0, 10) : reg.from} to ${until ? until.slice(0, 10) : reg.to}` : reg.from === reg.to ? `in ${reg.from}` : `${reg.from} to ${reg.to}${gaps.length ? ` (${gaps.join(', ')} not held)` : ''}`;
  const parts = [];
  if (suppliers?.contracts) parts.push(`${suppliers.matched[0].name} bought from ${suppliers.counterparts} ${suppliers.counterparts === 1 ? 'supplier' : 'suppliers'} under ${suppliers.contracts} published contract ${suppliers.contracts === 1 ? 'notice' : 'notices'} worth ${aud(suppliers.total_aud)}; the largest supplier by value is ${suppliers.top[0].counterpart} at ${aud(suppliers.top[0].total_aud)}`);
  if (customers?.contracts) parts.push(`${customers.matched[0].name}${customers.matched_count > 1 ? ` (and ${customers.matched_count - 1} more matching ${customers.matched_count - 1 === 1 ? 'entity' : 'entities'})` : ''} supplied ${customers.counterparts} federal ${customers.counterparts === 1 ? 'agency' : 'agencies'} under ${customers.contracts} published contract ${customers.contracts === 1 ? 'notice' : 'notices'} worth ${aud(customers.total_aud)}; the largest buyer is ${customers.top[0].counterpart} at ${aud(customers.top[0].total_aud)}`);
  const docs = direction === 'both' || direction === 'customers' || direction === 'suppliers' ? disclosed(reg.documents, asked, lim) : null;
  const docParts = [];
  for (const d of docs?.relies_on_it || []) docParts.push(`${d.source} names ${d.count} organisations (each ${d.relation}; ${d.dated}), among them ${d.list.slice(0, 5).map((x) => x.counterpart).join(', ')}`);
  const between = companyLinks(reg.documents?.companies, asked, { direction, since, until });
  const coParts = between ? companySentences(between) : [];
  if (between) { between.supplier_count = between.suppliers.length; between.customer_count = between.customers.length; }
  for (const d of docs?.it_relies_on || []) docParts.push(`${d.named_as} is ${d.relation}${d.published ? ` (${d.published.slice(0, 4)})` : ` (${d.dated})`}`);
  const found = parts.length > 0 || docParts.length > 0 || coParts.length > 0;
  return {
    organisation: asked, found,
    answer: found ? [parts.length ? `Federal contract notices published ${span}: ${parts.join('. ')}.` : null, docParts.length ? `Published lists (no contract values are published in them): ${docParts.join('. ')}.` : null, coParts.length ? `Published statements, each quoted with its page: ${coParts.join('. ')}.` : null].filter(Boolean).join(' ')
      : `No federal contract notice published ${span} names "${asked}" as buyer or supplier, and none of the published lists held names it. The register covers Australian Government agencies and their suppliers only; a company with no federal contract in the period is absent, which says nothing about its other suppliers or customers.`,
    suppliers, customers, disclosed: docs, company_links: between, coverage: { ...cover, window: span },
    limits: ['Contract values come from the federal register; the published lists carry none, and a value in a company statement is that company\'s own figure.', 'Company links are the ones found published so far, not a full supplier list, and each was true on its date; it may have changed since.', 'Being named as a customer, partner or tenant shows a link exists. It does not show that an incident at one side caused or will cause harm to the other.', 'A notice is published within 42 days of the contract starting, so the newest contracts may be missing.', 'Totals are contract values as published, including GST, over the whole contract term, not money paid in the window.'],
    source: SOURCE,
  };
}

const money = (s) => { const m = /(?:AUD|A\$|\$)\s*([\d][\d,]*(?:\.\d+)?)\s*(million|m|k|thousand|billion|bn)?\b/i.exec(String(s || '')); if (!m) return null; const n = Number(m[1].replace(/,/g, '')); const u = (m[2] || '').toLowerCase(); return n * (u === 'million' || u === 'm' ? 1e6 : u === 'k' || u === 'thousand' ? 1e3 : u === 'billion' || u === 'bn' ? 1e9 : 1); };
export const noticeIn = (s) => { const m = /\bCN\s?-?(\d{5,8})(?:-A\d+)?\b/i.exec(String(s || '')); return m ? `CN${m[1]}` : null; };

// Does this contract notice exist, for this supplier, at this amount? Checked against the register only.
export function verifyNotice(reg, { po_number, vendor, amount, question } = {}) {
  const text = [po_number, question].filter(Boolean).join(' ');
  const cn = noticeIn(text);
  const askedVendor = String(vendor || '').trim().slice(0, 200) || null;
  const askedAmount = Number.isFinite(Number(amount)) && amount !== '' && amount != null ? Number(amount) : money(question);
  const base = { po_number: cn || String(po_number || '').trim().slice(0, 80) || null, verified: null, status: 'not_checked', amount: null, vendor: askedVendor, checks: [], source: SOURCE, coverage: { from: reg.from, to: reg.to, contracts_in_register: reg.count, pulled_at: reg.pulledAt } };
  if (!cn) {
    return { ...base, status: 'not_a_contract_notice', answer: `NOT VERIFIED: ${base.po_number ? `"${base.po_number}" is not an Australian federal contract notice number (these read CN followed by digits)` : 'no purchase order number was given'}. This miner checks purchase records against the public AusTender register only and holds no private ERP data, so it cannot confirm or deny this order.` };
  }
  const c = reg.byCn.get(cn);
  if (!c) return { ...base, verified: false, status: 'not_found', answer: `NOT VERIFIED: contract notice ${cn} is not among the ${reg.count.toLocaleString('en-AU')} federal contract notices published ${reg.from} to ${reg.to} that this miner holds. It may be older, newer or mistyped.` };
  const checks = [{ check: 'notice exists', ok: true, found: `${c.cn}, published ${(c.published || '').slice(0, 10)}, buyer ${c.buyer}` }];
  if (askedVendor) {
    const a = norm(ALIASES[norm(askedVendor)] || askedVendor), s = norm(c.supplier);
    const aw = a.split(' '), sw = new Set(s.split(' '));
    const ok = a === s || (aw.length > 0 && aw.every((w) => sw.has(w))) || (/^\d{11}$/.test(askedVendor.replace(/\s/g, '')) && askedVendor.replace(/\s/g, '') === c.supplier_abn);
    checks.push({ check: 'supplier matches', ok, asked: askedVendor, found: c.supplier });
  }
  if (askedAmount != null) checks.push({ check: 'amount matches', ok: Math.abs(askedAmount - c.value_aud) <= Math.max(1, c.value_aud * 0.005), asked: askedAmount, found: c.value_aud });
  const bad = checks.filter((k) => !k.ok);
  const verified = bad.length === 0;
  const status = verified ? (c.amended ? 'published_amended' : 'published') : bad[0].check === 'supplier matches' ? 'supplier_mismatch' : 'amount_mismatch';
  const facts = `${c.buyer} to ${c.supplier}${c.supplier_abn ? ` (ABN ${c.supplier_abn})` : ''}, ${aud(c.value_aud)}, ${(c.start || '').slice(0, 10)} to ${(c.end || '').slice(0, 10)}${c.desc ? `, for ${c.desc}` : ''}`;
  return {
    ...base, verified, status, amount: c.value_aud, vendor: c.supplier, currency: 'AUD', buyer: c.buyer, supplier_abn: c.supplier_abn || null,
    published: (c.published || '').slice(0, 10), start: (c.start || '').slice(0, 10) || null, end: (c.end || '').slice(0, 10) || null, description: c.desc, amended: !!c.amended, first_value_aud: c.amended ? c.first_value_aud : undefined,
    checks, source_url: noticeUrl(c.cn),
    answer: verified ? `VERIFIED: contract notice ${c.cn} is published on AusTender: ${facts}.${c.amended ? ' The notice has been amended; this is its latest published value.' : ''}`
      : `NOT VERIFIED: contract notice ${c.cn} exists but ${bad.map((k) => (k.check === 'supplier matches' ? `the supplier on record is ${c.supplier}, not ${k.asked}` : `the published value is ${aud(c.value_aud)}, not ${aud(k.asked)}`)).join(' and ')}. On record: ${facts}.`,
  };
}

// What the network receives by default for a purchase-record question: the five standard fields and one sentence.
export const noticeView = (v) => ({ po_number: v.po_number, verified: v.verified, status: v.status, amount: v.amount, vendor: v.vendor, answer: v.answer, source_url: v.source_url || null });

// The organisation a plain question asks about: "who supplies the Department of Home Affairs", "customers of Telstra".
export function organisationIn(question) {
  const t = String(question || '').replace(/\s+/g, ' ').trim();
  const pats = [
    /\b(?:who|which|what)\b[^?.]{0,60}?\b(?:uses?|rel(?:y|ies)\s+on|depends?\s+on|runs?\s+on|hosts?\s+(?:on|with)|ships?\s+through|operates?\s+(?:at|from))\s+(?:the\s+)?(.+?)(?:\s+(?:and\b|in\s+(?:\d{4}|australia)|since|over|during|after|following|amid|by\s+value)|[?.,;]|$)/i,
    /\b(?:who|which|what)\s+(?:are|is)\s+(?:the\s+)?(.+?)['’]s?\s+(?:\w+\s+){0,2}(?:suppliers?|vendors?|contractors?|customers?|partners?|tenants?|users?|clients?|buyers?)\b/i,
    /\b(?:partners?|tenants?|users?)\s+(?:of|at)\s+(?:the\s+)?(.+?)(?:\s+(?:and\b|in\s+\d{4}|since|after|following|amid|during)|[?.,;]|$)/i,
    /\b(?:suppliers?|vendors?|contractors?|customers?|buyers?|clients?|contracts?)\s+(?:of|to|for|with|does|do|did)\s+(?:the\s+)?(.+?)(?:\s+(?:have|has|had|hold|depend|rely|use|buy|pay|and\b|in\s+\d{4}|since|over|during|after|following|amid|by\s+value|worth)|[?.,;]|$)/i,
    /\bwho\s+(?:supplies|sells\s+to|buys\s+from|contracts\s+with|pays|is\s+paid\s+by|provides\s+services\s+to)\s+(?:the\s+)?(.+?)(?:\s+(?:and\b|in\s+\d{4}|since|over|during|after|following|amid|by\s+value)|[?.,;]|$)/i,
    /\b(?:does|do|did|is|are)\s+(?:the\s+)?(.+?)\s+(?:depend|rely|buy|supply|sell|contract)\b/i,
    /\b(?:tied|linked|connected)\s+to\s+(?:the\s+)?(.+?)(?:\s+(?:and\b|in\s+\d{4}|since|after|following|amid|during|for\s+how)|[?.,;]|$)/i,
  ];
  for (const re of pats) { const m = re.exec(t); if (m && m[1].trim().length > 1) return m[1].trim().replace(/['’]s$/, ''); }
  return null;
}

// One answer for a request to the links miner: a named contract notice is checked; otherwise an organisation's links.
let cache = null;
export function register(dir, docDirs = []) {
  const mt = (d, re) => (d && fs.existsSync(d) ? fs.readdirSync(d).filter((f) => re.test(f)).map((f) => `${f}:${fs.statSync(path.join(d, f)).mtimeMs}`).join('|') : '');
  const stamp = [mt(dir, /^\d{4}-\d{2}\.json$/), ...[].concat(docDirs).map((d) => mt(d, /\.json$/))].join('#');
  if (!cache || cache.dir !== dir || cache.stamp !== stamp) { cache = { dir, stamp, reg: loadRegister(dir) }; cache.reg.documents = loadDocuments(docDirs); }
  return cache.reg;
}

export async function answerLinks(reg, q = {}, opts = {}) {
  const question = String(q.question || q.query || q.prompt || '').trim().slice(0, 4000);
  const po = String(q.po_number || q.notice || '').trim();
  if (noticeIn(`${po} ${question}`)) return { kind: 'notice', ...verifyNotice(reg, { po_number: po, vendor: q.vendor, amount: q.amount, question }) };
  const named2 = companyNamed(reg.documents?.companies, question);
  const organisation = String(q.organisation || q.organization || q.company || '').trim() || (named2?.link || named2?.unlinked ? named2.name : '') || organisationIn(question) || (po ? '' : String(q.vendor || '').trim() || named2?.name || '');
  // an order question that happens to name a company is an order check, not a list of links
  const named = Boolean(String(q.organisation || q.organization || q.company || '').trim());
  const split = splitOrders(question); if (split) return { ...split, po_number: po || null, vendor: String(q.vendor || '').trim() || null };
  const quotes = !po && compareQuotes(question); if (quotes) return quotes;
  const order = po || (!named && (awardIn(question) || /\b(?:PO|BPO|purchase order)\b[\s#:.-]*[A-Z0-9-]*\d/i.test(question) || checkStated(question, {}, { figuresOnly: true })));
  if (organisation && !order) {
    const since = /^\d{4}-\d{2}(-\d{2})?$/.test(q.since || '') ? (q.since.length === 7 ? `${q.since}-01` : q.since) : null;
    const until = /^\d{4}-\d{2}(-\d{2})?$/.test(q.until || '') ? (q.until.length === 7 ? `${q.until}-01` : q.until) : null;
    const direction = ['suppliers', 'customers'].includes(String(q.direction || '').toLowerCase()) ? String(q.direction).toLowerCase() : 'both';
    const l = linksFor(reg, organisation, { direction, since, until, limit: q.limit });
    // a question that names both companies is answered with their link first
    if (named2?.link && organisation === named2.name && l.found) {
      const k = named2.link;
      l.answer = `${k.buyer} is linked to ${k.supplier}: ${k.what} (${k.publisher}, ${k.published || 'undated page'}).${k.impact ? ` ${k.impact.text} (${k.impact.event}).` : ' No effect of an incident is stated in this link.'} ${l.answer}`;
    }
    if (named2?.unlinked && organisation === named2.name) l.answer = `No published link between ${named2.unlinked.join(' and ')} is held, which does not prove there is none. ${l.answer}`;
    const top = l.suppliers?.top?.[0] || l.customers?.top?.[0] || null;
    return { kind: 'links', po_number: null, verified: null, status: l.found ? 'supplier_links' : 'no_links_on_record', amount: top ? top.total_aud : null, vendor: top ? top.counterpart : null, currency: 'AUD', ...l };
  }
  return checkOrder({ po_number: po, vendor: q.vendor, amount: q.amount, question }, opts);
}

export const linksView = (a) => (a.kind === 'links'
  ? { po_number: null, verified: null, status: a.status, amount: a.amount, vendor: a.vendor, answer: a.answer, organisation: a.organisation, suppliers: a.suppliers, customers: a.customers, disclosed: a.disclosed, company_links: a.company_links, coverage: a.coverage, limits: a.limits, source: a.source }
  : noticeView(a));
