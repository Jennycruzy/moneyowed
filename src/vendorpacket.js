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

// "Which registry confirms that a CNPJ is active?": who keeps each kind of company or tax number, where it is read,
// and what the entry has to say. Asked without a number, so nothing is looked up.
const KEEPERS = [
  [/\bCNPJ\b|situa[cç][aã]o\s+cadastral/i, 'CNPJ', 'the Receita Federal do Brasil', 'the federal tax authority keeps the Cadastro Nacional da Pessoa Jurídica (CNPJ). Read the "Comprovante de Inscrição e de Situação Cadastral" on the Receita Federal\'s site (also reached through the Redesim portal): it is free and needs only the 14-digit number', 'The situação cadastral has to read ATIVA. SUSPENSA, INAPTA, BAIXADA or NULA all mean the company should not be contracted or paid as it stands', 'The state Junta Comercial holds the founding documents, and the state tax office (Sintegra) the ICMS registration; neither decides whether the CNPJ is active'],
  [/\bCPF\b/, 'CPF', 'the Receita Federal do Brasil', 'the federal tax authority keeps the register of individuals (CPF). Read the "Comprovante de Situação Cadastral no CPF" on its site, with the number and the date of birth', 'The status has to read REGULAR', ''],
  [/\bGSTIN\b|\bGST\s+(?:number|registration)\b/i, 'GSTIN', 'the GST portal of India (gst.gov.in), run by GSTN', 'use "Search Taxpayer" with the 15-character GSTIN; it shows the legal name, the state and the status', 'The status has to read Active; Cancelled or Suspended means no input tax credit on its invoices', 'The company itself (its CIN) is in the Ministry of Corporate Affairs register, which is a separate check'],
  [/\bCIN\b|\bMCA\b/, 'CIN', 'the Ministry of Corporate Affairs of India (the MCA portal)', 'look up the company master data by its CIN', 'The company status has to read Active; "Strike Off", "Under Liquidation" or "Dormant" does not pass', ''],
  [/\bVIES\b|\b(?:EU|European|intra-?community)\s+VAT\b|\bVAT\s+(?:number|ID|identification)\b[^.?]*\b(?:EU|Europe\w*|Germany|France|Italy|Spain|Netherlands|Ireland|Poland|member\s+state)\b/i, 'EU VAT number', 'VIES, the European Commission\'s VAT Information Exchange System', 'VIES passes the question to the tax authority of the member state that issued the number and returns valid or invalid, with the name and address where that state releases them', 'It has to come back valid; keep the consultation number as proof of the check', 'A number can be good at home and still not be in VIES, when the company is not registered for trade between EU countries; then ask its own tax office'],
  [/\bUK\s+VAT\b|\bVAT\b[^.?]*\b(?:UK|United\s+Kingdom|Britain|British|HMRC)\b|\bHMRC\b/i, 'UK VAT number', 'HM Revenue & Customs (HMRC)', 'use the "Check a UK VAT number" service on GOV.UK; it gives the registered name and address and a reference number for your records', 'The number has to be found, under the supplier\'s legal name', 'Since 2021 UK numbers are not in the EU\'s VIES, except Northern Ireland numbers with the XI prefix'],
  [/\bCompanies\s+House\b|\bUK\s+compan(?:y|ies)\b[^.?]*\b(?:number|regist\w+|active)\b/i, 'UK company number', 'Companies House', 'search the public register by name or 8-character company number', 'The status has to read Active, with accounts and the confirmation statement not overdue; "Dissolved" or "Active - Proposal to Strike Off" does not pass', ''],
  [/\bEIN\b|\bemployer\s+identification\s+number\b|\bTIN\s+match\w*/i, 'EIN', 'the Internal Revenue Service (IRS)', 'there is no public lookup of an EIN. Ask the supplier for its IRS letter (CP 575 or 147C) and a signed Form W-9; a payer enrolled in the IRS TIN Matching program can check that the name and number agree', 'The name on the IRS letter has to be the legal name on the contract', 'Whether the company exists and is in good standing is a separate check with the Secretary of State of the state where it was formed'],
  [/\bABN\b|\bAustralian\s+business\s+number\b/i, 'ABN', 'the Australian Business Register (ABN Lookup), kept by the Australian Taxation Office', 'search abr.business.gov.au by the 11-digit ABN', 'The ABN status has to read Active, and the GST line shows whether it is registered for GST and from when', 'A company\'s own registration (its ACN) is with ASIC'],
  [/\bACN\b|\bASIC\b/, 'ACN', 'the Australian Securities and Investments Commission (ASIC)', 'search the ASIC company register by name or 9-digit ACN', 'The status has to read Registered; "Deregistered" or "External Administration" does not pass', ''],
  [/\bSIRE[NT]\b|\bSirene\b/i, 'SIREN or SIRET', 'INSEE, which keeps the Sirene register of France', 'read it on annuaire-entreprises.data.gouv.fr or the Sirene site, by the 9-digit SIREN or 14-digit SIRET', 'The company has to be shown as active ("en activité"), and the establishment as open; "cessée" or "fermé" does not pass', 'The commercial court register (RCS, read through Infogreffe or the Registre national des entreprises) shows the legal form, the directors and any insolvency'],
  [/\bLEI\b|\blegal\s+entity\s+identifier\b/i, 'LEI', 'GLEIF, the Global Legal Entity Identifier Foundation', 'search gleif.org by the 20-character LEI; the record is issued by one of its accredited LEI issuers', 'The entity status has to read ACTIVE and the registration status ISSUED; LAPSED means the yearly renewal was missed, so the entry is out of date', 'An LEI shows who the entity is, not that its tax registration is in order'],
  [/\bRFC\b|\bSAT\b[^.?]*\bM[eé]xic\w+|\bM[eé]xic\w+[^.?]*\b(?:tax\s+(?:id|number)|regist\w+)\b/i, 'RFC', 'the Servicio de Administración Tributaria (SAT) of Mexico', 'ask for the supplier\'s "Constancia de Situación Fiscal" and check its QR code or the RFC on the SAT site', 'The status has to read ACTIVO, and the supplier must not be on the SAT\'s article 69-B list of invoice issuers', ''],
  [/\bCUIT\b|\bAFIP\b|\bARCA\b/, 'CUIT', 'ARCA of Argentina (the tax agency, formerly AFIP)', 'read the "Constancia de inscripción" for the 11-digit CUIT on its site', 'The registration has to be current, with the taxes the supplier invoices under listed', ''],
  [/\bUEN\b|\bACRA\b/, 'UEN', 'the Accounting and Corporate Regulatory Authority (ACRA) of Singapore', 'search BizFile by name or UEN', 'The status has to read Live; "Struck Off" or "In Liquidation" does not pass', ''],
  [/\bHandelsregister\b|\bHR[AB]\s+number\b|\bGerman\s+(?:commercial\s+)?regist\w+/i, 'German register number', 'the commercial register (Handelsregister) kept by the local courts of Germany', 'read it free of charge on handelsregister.de, by the court and the HRA or HRB number', 'The entry has to be current, without a note of dissolution (aufgelöst), deletion (gelöscht) or insolvency', 'A German VAT number is confirmed separately, by the Bundeszentralamt für Steuern or VIES'],
  [/\bKvK\b|\bKamer\s+van\s+Koophandel\b/i, 'KvK number', 'the Kamer van Koophandel (the Dutch Chamber of Commerce)', 'search the Handelsregister on kvk.nl by name or 8-digit KvK number', 'The registration has to be active, not ended ("uitgeschreven")', ''],
  [/\bpartita\s+IVA\b|\bAgenzia\s+delle\s+Entrate\b/i, 'partita IVA', 'the Agenzia delle Entrate of Italy', 'use its "Verifica partita IVA" service with the 11-digit number', 'The number has to be shown as active (attiva)', 'The company itself is in the Registro delle Imprese kept by the chambers of commerce'],
];
export function whichRegister(text) {
  const t = String(text || '').replace(/\s+/g, ' '); if (/\d{6,}/.test(t.replace(/[\s./-]/g, ''))) return null;
  if (!/\b(?:which|what|where|who)\b[^?]*\b(?:regist\w+|authorit\w+|agenc\w+|database|portal|source|body|office|site|website|service|system|issues?|maintains?|keeps?)\b|\bhow\s+(?:do|can|should|would)\s+(?:I|we|you|one|a\s+\w+)\b[^?]*\b(?:confirm|verify|check|validate|look\s?up)\b|\bwhere\s+(?:do|can|should)\b[^?]*\b(?:confirm|verify|check|validate|look\s?up)\b/i.test(t)) return null;
  const k = KEEPERS.find(([re]) => re.test(t)); if (!k) return null; const [, id, who, how, good, also] = k, cap = (x) => x[0].toUpperCase() + x.slice(1);
  return { vendor: null, vat_number: null, valid: null, registered_name: null, registered_address: null, status: 'explained', checks: [],
    answer: `${who.replace(/^the /, 'THE ').replace(/^[^,(]+/, (x) => x.toUpperCase())}. For ${/^(?:EU|EIN|LEI|ABN|ACN|RFC)\b/.test(id) ? 'an' : 'a'} ${id}, ${how}. ${good}.${also ? ` ${also}.` : ''} Do the check yourself on the official site, not on a copy the supplier sends, and keep the dated result with the supplier's file. No number was given, so nothing was looked up.` };
}
