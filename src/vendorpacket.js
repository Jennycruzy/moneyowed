// A vendor packet: the onboarding evidence written out in the question itself (legal name, bank letter, registry extract,
// certificate, screening result). Each check is judged on that evidence and on the policy the packet states, and nothing
// is looked up, because the question asks about the packet and the company in it may not exist outside it.

const flat = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const ENDS = { limited: 'ltd', incorporated: 'inc', corporation: 'corp', company: 'co' };
// "suffix equivalents Ltd/Limited and Inc/Incorporated match": only the spelling of the ending is evened out
const same = (a, b) => { const n = (s) => flat(s).split(' ').map((w) => ENDS[w] || w).join(' '); return n(a) === n(b); };
const dateIn = (s) => (/\b(\d{4})-(\d{2})-(\d{2})\b/.exec(String(s || '')) || [])[0] || null;
const mod97 = (s) => { let r = 0; for (const c of s) for (const d of String(parseInt(c, 36))) r = (r * 10 + +d) % 97; return r; };
const ibanOk = (x) => { const s = x.replace(/\s/g, '').toUpperCase(); return /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s) && mod97(s.slice(4) + s.slice(0, 4)) === 1; };
const gstinCheck = (g) => { const cs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; let t = 0; [...g.slice(0, 14)].forEach((c, i) => { const v = cs.indexOf(c) * (i % 2 ? 2 : 1); t += Math.floor(v / 36) + (v % 36); }); return cs[(36 - (t % 36)) % 36]; };

// the form a tax number must have, where the form is public; null when it is fine or no rule is held
export function taxForm(id, label = '', country = '') {
  const x = String(id || '').replace(/[\s.]/g, '').toUpperCase(); if (!x) return null;
  if (/GSTIN/i.test(label) || /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(x)) { if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(x)) return `GSTIN ${x} is not in the form of a GSTIN (15 characters: state code, PAN, entity number, Z, check character)`; const c = gstinCheck(x); return c === x[14] ? null : `the check character of GSTIN ${x} does not compute (it should end in ${c}, not ${x[14]})`; }
  const RULE = { DE: [/^DE\d{9}$/, 'DE and 9 digits'], FR: [/^FR[0-9A-Z]{2}\d{9}$/, 'FR, 2 characters and 9 digits'], IT: [/^IT\d{11}$/, 'IT and 11 digits'], NL: [/^NL\d{9}B\d{2}$/, 'NL, 9 digits, B and 2 digits'], BE: [/^BE[01]\d{9}$/, 'BE and 10 digits'], AT: [/^ATU\d{8}$/, 'ATU and 8 digits'], PL: [/^PL\d{10}$/, 'PL and 10 digits'], SE: [/^SE\d{12}$/, 'SE and 12 digits'], DK: [/^DK\d{8}$/, 'DK and 8 digits'], GB: [/^GB(?:\d{9}|\d{12})$/, 'GB and 9 or 12 digits'] };
  const k = x.slice(0, 2), r = RULE[k]; if (r && /VAT|tax/i.test(label)) return r[0].test(x) ? null : `VAT number ${x} is not in the form of a ${k} VAT number (${r[1]}); it has ${x.slice(2).length} characters after ${k}`;
  if (/EIN/i.test(label) && !/^\d{2}-?\d{7}$/.test(x)) return `EIN ${id} is not in the form of a US EIN (2 digits, 7 digits)`;
  void country; return null;
}

export function readPacket(text) {
  const t = String(text || ''), at = /\b(?:vendor|supplier|onboarding|KYC|counterparty)\s+(?:packet|file|record|dossier|pack|documents?)\s*:/i.exec(t); if (!at) return null;
  const body = t.slice(at.index + at[0].length), F = [];
  for (const part of body.split(/\s+[-•*]\s+(?=[A-Z](?:[^:]|:(?!\s)){1,60}?:\s)|\n+\s*[-•*]?\s*(?=[A-Z](?:[^:]|:(?!\s)){1,60}?:\s)/)) { const m = /^\s*[-•*]?\s*((?:[^:]|:(?!\s))+?):\s+([\s\S]*)$/.exec(part.trim()); if (m) F.push({ label: m[1].trim(), value: m[2].trim().replace(/\s+/g, ' ') }); }
  if (F.length < 4) return null; const get = (re, not) => F.find((f) => re.test(f.label) && !(not && not.test(f.label)));
  const exp = get(/^(?:expires?|expiry|expiration|valid\s+(?:until|to|through))/i), iso = get(/\bISO\s?\d{4,5}|\bcertificat/i, /^(?:expires?|issued)/i), tax = get(/^tax\s+id|\bVAT\b|\bGSTIN\b|\bEIN\b|\bABN\b|\bTIN\b|tax\s+(?:number|identifier)/i), scr = get(/sanction|screening/i, /^policy/i);
  return { fields: F, legal: get(/^legal\s+name|^(?:registered\s+)?company\s+name|^vendor\s+name|^supplier\s+name/i)?.value || null, country: get(/^country/i)?.value || null, snapshot: dateIn(get(/^snapshot|^as\s+of|^packet\s+date|^date$/i)?.value),
    holder: get(/account\s+holder|beneficiary\s+name|account\s+name/i)?.value || null, regName: get(/(?:registry|register|registration)\s+(?:extract\s+)?name|registered\s+name/i)?.value || null, regNo: get(/registry\s+number|registration\s+number|company\s+(?:number|no\b)|^CIN$|^CRN$|^HRB?\b|^UEN$|^ABN$/i),
    tax, iso, expires: dateIn(exp?.value) || dateIn(iso?.value.replace(/.*?(?:expires?|valid\s+(?:until|to))/i, '')), screening: scr, screenDate: dateIn(scr?.label), iban: get(/^IBAN/i)?.value || null, account: get(/account\s+number|IFSC|routing|sort\s+code|SWIFT|BIC/i),
    policy: get(/^policy/i)?.value || '' };
}

export function packetCheck(text, { now = new Date() } = {}) {
  const p = readPacket(text); if (!p || !p.legal) return null;
  const on = p.snapshot || now.toISOString().slice(0, 10), C = [], add = (check, result, say) => C.push({ check, result, detail: say }), notes = [];
  // tax number
  if (!p.tax) add('tax number', 'not_evidenced', 'no tax number is in the packet'); else { add('tax number', 'pass', `${p.tax.label} ${p.tax.value} is on file`); const f = taxForm(p.tax.value, p.tax.label, p.country); if (f) notes.push(f); }
  // bank account: the holder named by the bank against the legal name
  if (p.iban && !ibanOk(p.iban)) add('bank account', 'fail', `IBAN ${p.iban} fails its own check digits, so it is mistyped or made up`);
  else if (!p.holder) add('bank account', p.iban || p.account ? 'not_evidenced' : 'not_evidenced', p.iban || p.account ? 'an account is given but no bank confirmation of who holds it' : 'no bank account or holder is in the packet');
  else if (!same(p.holder, p.legal)) add('bank account', 'fail', `the bank confirms the holder as ${p.holder}, not ${p.legal}`);
  else add('bank account', 'pass', `the bank confirmation names ${p.holder} as holder${p.iban ? `, and IBAN ${p.iban} has valid check digits` : ''}`);
  // registration
  if (p.regName) add('registration', same(p.regName, p.legal) ? 'pass' : 'fail', same(p.regName, p.legal) ? `the registry extract names ${p.regName}${p.regNo ? ` (${p.regNo.label} ${p.regNo.value})` : ''}` : `the registry extract names ${p.regName}, not ${p.legal}`);
  else add('registration', 'not_evidenced', p.regNo ? `${p.regNo.label} ${p.regNo.value} is given, but the packet has no registry extract, so the registered name cannot be compared with ${p.legal}` : 'no registry extract or number is in the packet');
  // certificate
  if (!p.iso) add('certificate', 'not_evidenced', 'no certificate is in the packet'); else if (!p.expires) add('certificate', 'not_evidenced', `${p.iso.label} ${p.iso.value} is listed without an expiry date`);
  else add('certificate', p.expires >= on ? 'pass' : 'fail', p.expires >= on ? `${p.iso.label} ${p.iso.value.split(/\s+-\s+/)[0]} runs to ${p.expires}, after ${p.snapshot ? `the snapshot date ${on}` : `today (${on})`}` : `${p.iso.label} ${p.iso.value.split(/\s+-\s+/)[0]} expired on ${p.expires}, before ${p.snapshot ? `the snapshot date ${on}` : `today (${on})`}`);
  // sanctions
  if (!p.screening) add('sanctions', 'not_evidenced', 'no screening result is in the packet');
  else { const v = p.screening.value, clear = /\bno\s+(?:hits?|match(?:es)?|results?|records?)\b|\bclear(?:ed)?\b|\bnegative\b|\b(?:0|zero)\s+hits?\b|\bnot\s+listed\b/i.test(v) && !/\b(?:possible|potential|partial)\s+(?:hit|match)|\b[1-9]\d*\s+hits?\b/i.test(v);
    add('sanctions', clear ? 'pass' : 'fail', clear ? `screening${p.screenDate ? ` of ${p.screenDate}` : ''}: ${v.replace(/\.$/, '')}` : `screening${p.screenDate ? ` of ${p.screenDate}` : ''} reports: ${v.replace(/\.$/, '')}`);
    if (clear && p.screenDate && p.snapshot && p.screenDate < p.snapshot) notes.push(`the screening is dated ${p.screenDate}, ${Math.round((Date.parse(p.snapshot) - Date.parse(p.screenDate)) / 864e5)} days before the snapshot`); }
  const fail = C.filter((c) => c.result === 'fail'), open = C.filter((c) => c.result === 'not_evidenced'), ok = C.filter((c) => c.result === 'pass'), bad = [...fail, ...open];
  const lead = bad.length ? `COMBINED RESULT: FAIL for ${p.legal}. Failing check${bad.length > 1 ? 's' : ''}: ${bad.map((c) => `${c.check} (${c.detail})`).join('; ')}.` : `COMBINED RESULT: PASS for ${p.legal}: all five checks are evidenced in the packet and none fails.`;
  const answer = `${lead}${ok.length ? ` ${bad.length ? 'Passed' : 'Evidence'}: ${ok.map((c) => `${c.check}: ${c.detail}`).join('; ')}.` : ''}${notes.length ? ` To confirm before paying: ${notes.join('; ')}.` : ''}${p.policy ? ' The packet\'s own policy was applied (name endings such as Ltd and Limited count as equal; a certificate is good through its expiry date; any sanctions hit holds the supplier).' : ''} Judged on the packet as written in the question; no register, bank or list was read for it.`;
  return { vendor: p.legal, vat_number: p.tax?.value || null, valid: null, registered_name: p.regName, registered_address: null, status: bad.length ? 'packet_fail' : 'packet_pass', verified: !bad.length, failing_checks: bad.map((c) => c.check), checks: C, cautions: notes, answer };
}

// which of two names goes on the contract
export function nameQuestion(text) {
  const t = String(text || ''); if (!/\b(?:trading\s+name|trade\s+name|nome\s+fantasia|nombre\s+comercial|nom\s+commercial|doing\s+business\s+as|d\/?b\/?a|brand\s+name|business\s+name)\b/i.test(t) || !/\b(?:legal\s+name|raz[aã]o\s+social|raz[oó]n\s+social|raison\s+sociale|registered\s+(?:legal\s+)?name|which\s+(?:one|name)|contract(?:ing)?)\b/i.test(t)) return null;
  const br = /nome\s+fantasia|raz[aã]o\s+social/i.test(t), es = /nombre\s+comercial|raz[oó]n\s+social/i.test(t) && !br, fr = /nom\s+commercial|raison\s+sociale/i.test(t);
  const legalWord = br ? 'razão social' : es ? 'razón social' : fr ? 'raison sociale' : 'registered legal name', tradeWord = br ? 'nome fantasia' : es ? 'nombre comercial' : fr ? 'nom commercial' : 'trading name';
  return { vendor: null, vat_number: null, valid: null, registered_name: null, registered_address: null, status: 'explained', checks: [],
    answer: `THE ${legalWord.toUpperCase()}. It is the registered legal name: the name under which the company exists in the official register${br ? ' (its CNPJ registration at the Receita Federal)' : ''} and the only one that can sign a contract, issue an invoice${br ? ' (nota fiscal)' : ''} and hold the bank account. The ${tradeWord} is a brand used towards customers: it is optional, can change without a new registration, and is not a legal person. Contract with the ${legalWord} and its registration number${br ? ' (CNPJ)' : ''}; add the ${tradeWord} only as "trading as". When onboarding, check that the ${legalWord} on the register extract is also the name on the tax registration and on the bank account: a payment asked for in the trading name alone, or in a third name, is a reason to hold it.` };
}
