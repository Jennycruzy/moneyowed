// Two answers from each provider's own published incident record (src/statusstore.js):
//   recordAt       was the provider itself reporting an incident at that time, in that region?
//   outageHistory  how long did its past incidents last?
// No language model and no estimate. Every answer says whose claim it is, what the record covers, and that a provider
// incident at the same time is not, by itself, evidence that it caused anyone else's incident.
import { ALL_SOURCES, STATUS_ONLY } from './vendors.js';
import { readStatus, statuspageEvent, RECORD_NOTE, NOT_KEPT, AZURE_REGIONS } from './statusstore.js';

export const PROVIDERS = [...ALL_SOURCES, ...STATUS_ONLY];
const info = (id) => PROVIDERS.find((v) => v.vendor === id);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- which provider
// Names that are also ordinary words (Sanity, Prisma) are matched in free text only with a product word beside them.
const NAMES = [
  ['aws', /\b(aws|amazon web services)\b/i],
  ['gcp', /\b(google cloud( platform)?|gcp)\b/i],
  ['azure', /\b(microsoft )?azure\b/i],
  ['github', /\bgithub\b/i],
  ['jira-service-management', /\b(jira service management|jsm)\b/i],
  ['jira', /\bjira\b(?! service management)/i],
  ['confluence', /\bconfluence\b/i],
  ['bitbucket', /\bbitbucket\b/i],
  ['vercel', /\bvercel\b/i],
  ['digitalocean', /\bdigital ?ocean\b/i],
  ['twilio', /\btwilio\b/i],
  ['linode', /\b(linode|akamai (connected )?cloud)\b/i],
  ['akamai', /\bakamai\b(?! (connected )?cloud)/i],
  ['mailgun', /\bmailgun\b/i],
  ['sanity', /\bsanity(\.io| cms| studio| content lake)/i],
  ['prisma', /\bprisma( data platform| postgres| accelerate| orm)\b/i],
  ['mapbox', /\bmapbox\b/i],
  ['buildkite', /\bbuildkite\b/i],
  ['alchemy', /\balchemy\b/i],
  ['quicknode', /\bquick ?node\b/i],
  ['infura', /\binfura\b/i],
  ['yotpo', /\byotpo\b/i],
  ['bazaarvoice', /\bbazaar ?voice\b/i],
  ['xero', /\bxero\b/i],
  ['canva', /\bcanva\b/i],
  ['snowflake', /\bsnowflake\b/i],
  ['mongodb', /\bmongo ?db\b/i],
  ['squarespace', /\bsquarespace\b/i],
];
const ATLASSIAN = ['jira', 'confluence', 'jira-service-management', 'bitbucket'];

export function findProviders(text, param) {
  const p = String(param || '').trim().toLowerCase();
  if (p) {
    const exact = PROVIDERS.find((v) => v.vendor === p || v.name.toLowerCase() === p || v.vendor === p.replace(/\s+/g, '-'));
    if (exact) return [exact.vendor];
    if (p === 'atlassian') return [...ATLASSIAN];
    if (p === 'sanity' || p === 'prisma') return [p];
    const hit = NAMES.filter(([, re]) => re.test(p)).map(([id]) => id);
    if (hit.length) return hit;
  }
  const t = String(text || '');
  const hit = NAMES.filter(([, re]) => re.test(t)).map(([id]) => id);
  if (!hit.some((h) => ATLASSIAN.includes(h)) && /\batlassian\b/i.test(`${t} ${p}`)) hit.push(...ATLASSIAN);
  return [...new Set(hit)];
}

// ---------- where
// City to each cloud's own region code. Only pairs published by the cloud itself are listed.
const CITY = [
  { key: 'sydney', label: 'Sydney', re: /\bsydney\b/i, aws: ['ap-southeast-2'], gcp: ['australia-southeast1'], azure: ['Australia East'], page: /\b(sydney|syd\d{0,2}|au-syd|ap-southeast-2|australia[ -]east|australia-southeast1)\b/i },
  { key: 'melbourne', label: 'Melbourne', re: /\bmelbourne\b/i, aws: ['ap-southeast-4'], gcp: ['australia-southeast2'], azure: ['Australia Southeast'], page: /\b(melbourne|mel\d{0,2}|au-mel|ap-southeast-4|australia[ -]southeast(?!\d)|australia-southeast2)\b/i },
  { key: 'canberra', label: 'Canberra', re: /\bcanberra\b/i, aws: [], gcp: [], azure: ['Australia Central', 'Australia Central 2'], page: /\b(canberra|australia[ -]central)\b/i },
  { key: 'australia', label: 'Australia', re: /\baustralian?\b(?! (east|southeast|central))/i, aws: ['ap-southeast-2', 'ap-southeast-4'], gcp: ['australia-southeast1', 'australia-southeast2'], azure: ['Australia East', 'Australia Southeast', 'Australia Central', 'Australia Central 2'], page: /\b(australia\w*|sydney|melbourne|canberra|syd\d{0,2}|mel\d{0,2}|au-[a-z]{3}|ap-southeast-[24])\b/i },
  { key: 'singapore', label: 'Singapore', re: /\bsingapore\b/i, aws: ['ap-southeast-1'], gcp: ['asia-southeast1'], azure: ['Southeast Asia'], page: /\b(singapore|sgp?\d{0,2}|ap-southeast-1|southeast asia|asia-southeast1)\b/i },
  { key: 'tokyo', label: 'Tokyo', re: /\btokyo\b/i, aws: ['ap-northeast-1'], gcp: ['asia-northeast1'], azure: ['Japan East'], page: /\b(tokyo|ap-northeast-1|japan east|asia-northeast1)\b/i },
  { key: 'virginia', label: 'N. Virginia', re: /\b(n\.?|northern) virginia\b/i, aws: ['us-east-1'], gcp: ['us-east4'], azure: ['East US'], page: /\b(virginia|us-east-1|us-east4)\b/i },
  { key: 'oregon', label: 'Oregon', re: /\boregon\b/i, aws: ['us-west-2'], gcp: ['us-west1'], azure: [], page: /\b(oregon|us-west-2|us-west1)\b/i },
  { key: 'ohio', label: 'Ohio', re: /\bohio\b/i, aws: ['us-east-2'], gcp: [], azure: [], page: /\b(ohio|us-east-2)\b/i },
  { key: 'ireland', label: 'Ireland', re: /\b(ireland|dublin)\b/i, aws: ['eu-west-1'], gcp: [], azure: ['North Europe'], page: /\b(ireland|dublin|eu-west-1|north europe)\b/i },
  { key: 'london', label: 'London', re: /\blondon\b/i, aws: ['eu-west-2'], gcp: ['europe-west2'], azure: ['UK South'], page: /\b(london|lon\d{0,2}|eu-west-2|uk south|europe-west2)\b/i },
  { key: 'frankfurt', label: 'Frankfurt', re: /\bfrankfurt\b/i, aws: ['eu-central-1'], gcp: ['europe-west3'], azure: ['Germany West Central'], page: /\b(frankfurt|fra\d{0,2}|eu-central-1|germany west central|europe-west3)\b/i },
  { key: 'paris', label: 'Paris', re: /\bparis\b/i, aws: ['eu-west-3'], gcp: ['europe-west9'], azure: ['France Central'], page: /\b(paris|eu-west-3|france central|europe-west9)\b/i },
  { key: 'mumbai', label: 'Mumbai', re: /\bmumbai\b/i, aws: ['ap-south-1'], gcp: ['asia-south1'], azure: [], page: /\b(mumbai|ap-south-1|asia-south1)\b/i },
  { key: 'bahrain', label: 'Bahrain', re: /\bbahrain\b/i, aws: ['me-south-1'], gcp: [], azure: [], page: /\b(bahrain|me-south-1)\b/i },
  { key: 'uae', label: 'UAE', re: /\b(uae|united arab emirates|dubai)\b/i, aws: ['me-central-1'], gcp: [], azure: ['UAE North'], page: /\b(uae|dubai|me-central-1|uae north)\b/i },
  { key: 'sao-paulo', label: 'São Paulo', re: /\bs[aã]o paulo\b/i, aws: ['sa-east-1'], gcp: ['southamerica-east1'], azure: ['Brazil South'], page: /\b(s[aã]o paulo|sa-east-1|brazil south|southamerica-east1)\b/i },
];
const AWS_CODE = /\b((?:us|eu|ap|sa|ca|me|af|il|mx)(?:-gov)?-(?:north|south|east|west|central|northeast|southeast|northwest|southwest)-\d)\b/i;
const GCP_CODE = /\b((?:us|europe|asia|australia|southamerica|northamerica|me|africa)-(?:north|south|east|west|central|northeast|southeast|northwest|southwest)\d{1,2})\b/i;
const ZONE_CITY = /\b(sydney|melbourne|canberra|hobart|brisbane|adelaide|darwin|perth|auckland|wellington|singapore|tokyo|london|new york)\s+(?:local\s+)?time\b/gi;
const ANY_PLACE = new RegExp(`${CITY.map((c) => c.page.source).join('|')}|${AWS_CODE.source}|${GCP_CODE.source}|${AZURE_REGIONS.map((n) => `\\b${esc(n)}\\b`).join('|')}`, 'i');

const CLOUD_WORD = { aws: /\b(aws|amazon)\b/i, gcp: /\b(gcp|google)\b/i, azure: /\bazure\b/i };
export function findPlace(text, param) {
  const raw = String(param || '').trim();
  const t = (raw || String(text || '')).replace(ZONE_CITY, ' ');
  // other providers' pages write a cloud region by its city ("AWS Sydney"), so the code also matches that city
  const codePage = (cloud, c) => { const city = CITY.find((x) => x.key !== 'australia' && x[cloud].length === 1 && x[cloud][0] === c); return new RegExp(`\\b${esc(c)}\\b${city ? `|${city.re.source}` : ''}`, 'i'); };
  let m = AWS_CODE.exec(t);
  if (m) { const c = m[1].toLowerCase(); return { label: c, aws: [c], gcp: [], azure: [], page: codePage('aws', c), implies: 'aws' }; }
  m = GCP_CODE.exec(t);
  if (m) { const c = m[1].toLowerCase(); return { label: c, aws: [], gcp: [c], azure: [], page: codePage('gcp', c), implies: 'gcp' }; }
  const az = AZURE_REGIONS.find((n) => new RegExp(`\\b${n.replace(/ /g, '\\s+')}\\b(?!\\s*\\d)`, 'i').test(t));
  if (az) return { label: az, aws: [], gcp: [], azure: [az], page: new RegExp(`\\b${az.replace(/ /g, '[ -]')}\\b`, 'i'), implies: 'azure' };
  const city = CITY.find((c) => c.re.test(t));
  if (city) return { label: city.label, aws: city.aws, gcp: city.gcp, azure: city.azure, page: city.page };
  if (raw && /global|all regions|worldwide/i.test(raw)) return null;
  if (raw) return { label: raw.slice(0, 60), aws: [], gcp: [], azure: [], page: new RegExp(`\\b${esc(raw.slice(0, 60))}\\b`, 'i'), free: true };
  return null;
}

// How one incident sits against the place asked: named there, global, region not stated, or somewhere else.
export function scopeOf(source, e, place) {
  if (!place) return 'any';
  if (source === 'aws' || source === 'gcp') {
    const codes = place[source];
    const regs = e.regions || [];
    if (place.free ? regs.some((r) => place.page.test(r)) : regs.some((r) => codes.includes(r))) return 'named';
    if (regs.includes('global')) return 'global';
    return regs.length ? 'other' : 'unstated';
  }
  if (source === 'azure') {
    const regs = e.regions || [];
    if (place.free) return regs.some((r) => place.page.test(r)) || place.page.test(e.title || '') ? 'named' : regs.length ? 'other' : 'unstated';
    if (regs.some((r) => place.azure.includes(r))) return 'named';
    return regs.length ? 'other' : 'unstated';
  }
  // a line that names a different cloud ("Azure - Australia East") is not the region of the cloud asked about
  const strings = [...(e.services || []), e.title || ''];
  const mine = place.implies ? CLOUD_WORD[place.implies] : null;
  const names = (x) => place.page.test(x) && !(mine && !mine.test(x) && Object.values(CLOUD_WORD).some((re) => re !== mine && re.test(x)));
  if (strings.some(names)) return 'named';
  return ANY_PLACE.test(strings.join(' | ')) ? 'other' : 'unstated';
}

// ---------- when
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const MON_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const FIXED = { UTC: 0, GMT: 0, Z: 0, AEDT: 660, AEST: 600, ACDT: 630, ACST: 570, AWST: 480, NZDT: 780, NZST: 720, EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, MDT: -360, PST: -480, PDT: -420, BST: 60, CET: 60, CEST: 120, IST: 330, SGT: 480, JST: 540, HKT: 480 };
const IANA = { sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', canberra: 'Australia/Sydney', hobart: 'Australia/Hobart', brisbane: 'Australia/Brisbane', adelaide: 'Australia/Adelaide', darwin: 'Australia/Darwin', perth: 'Australia/Perth', auckland: 'Pacific/Auckland', wellington: 'Pacific/Auckland', singapore: 'Asia/Singapore', tokyo: 'Asia/Tokyo', london: 'Europe/London', 'new york': 'America/New_York' };

// minutes east of UTC for a named zone at a given instant
export function zoneOffsetMin(zone, utcMs) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMs) / 60000);
}
function toUtc(y, mo, d, h, mi, zone) {
  const wall = Date.UTC(y, mo, d, h, mi);
  if (zone.iana) {
    let t = wall - zoneOffsetMin(zone.iana, wall) * 60000;
    t = wall - zoneOffsetMin(zone.iana, t) * 60000;
    return new Date(t);
  }
  return new Date(wall - zone.min * 60000);
}
function zoneIn(text) {
  const t = String(text);
  let m = /\b(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?\b/i.exec(t);
  if (m) { const min = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)); return { min, label: `UTC${m[1]}${m[2]}${m[3] ? `:${m[3]}` : ''}`, stated: true }; }
  m = /\b(sydney|melbourne|canberra|hobart|brisbane|adelaide|darwin|perth|auckland|wellington|singapore|tokyo|london|new york)\s+(?:local\s+)?time\b/i.exec(t);
  if (m) return { iana: IANA[m[1].toLowerCase()], label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} time`, stated: true };
  m = /\b(UTC|GMT|AEDT|AEST|ACDT|ACST|AWST|NZDT|NZST|EST|EDT|CST|CDT|MST|MDT|PST|PDT|BST|CEST|CET|IST|SGT|JST|HKT)\b/.exec(t);
  if (m) return { min: FIXED[m[1]], label: m[1], stated: true };
  if (/\d{2}:\d{2}(?::\d{2})?Z\b/.test(t)) return { min: 0, label: 'UTC', stated: true };
  m = /\d{2}:\d{2}(?::\d{2})?\s*([+-])(\d{2}):?(\d{2})\b/.exec(t);
  if (m) { const min = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])); return { min, label: `UTC${m[1]}${m[2]}:${m[3]}`, stated: true }; }
  return { min: 0, label: 'UTC', stated: false };
}
function clockIn(text) {
  const t = String(text);
  let m = /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/i.exec(t);
  if (m) {
    let h = Number(m[1]) % 12;
    if (/^p/i.test(m[3])) h += 12;
    return Number(m[1]) >= 1 && Number(m[1]) <= 12 ? { h, mi: Number(m[2] || 0) } : null;
  }
  m = /(?:^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?!\d)/.exec(t);
  if (m) return { h: Number(m[1]), mi: Number(m[2]) };
  m = /\b([01]\d|2[0-3])([0-5]\d)\s*(?:hrs|hours|h)\b/i.exec(t);
  if (m) return { h: Number(m[1]), mi: Number(m[2]) };
  return null;
}
const validDay = (y, mo, d) => { const x = new Date(Date.UTC(y, mo, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === mo && x.getUTCDate() === d; };

// One date, with or without a clock time, read from a short piece of text.
function oneDate(text) {
  const t = String(text);
  let m = /\b(\d{4})([-/])(\d{2})\2(\d{2})(?!\d)/.exec(t);
  if (m) return { y: +m[1], mo: +m[3] - 1, d: +m[4], at: m.index, len: m[0].length };
  m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE}\\.?,?\\s+(\\d{4})\\b`, 'i').exec(t);
  if (m) return { y: +m[3], mo: MON[m[2].toLowerCase().slice(0, 3)], d: +m[1], at: m.index, len: m[0].length };
  m = new RegExp(`\\b${MON_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'i').exec(t);
  if (m) return { y: +m[3], mo: MON[m[1].toLowerCase().slice(0, 3)], d: +m[2], at: m.index, len: m[0].length };
  // dots are written day.month.year
  m = /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(t);
  if (m) return { y: +m[3], mo: +m[2] - 1, d: +m[1], at: m.index, len: m[0].length };
  m = /\b(\d{1,2})([/-])(\d{1,2})\2(\d{4})\b/.exec(t);
  if (m) {
    const a = +m[1], b = +m[3];
    if (a > 12 && b <= 12) return { y: +m[4], mo: b - 1, d: a, at: m.index, len: m[0].length };
    if (b > 12 && a <= 12) return { y: +m[4], mo: a - 1, d: b, at: m.index, len: m[0].length };
    return { unclear: `the date ${m[0]} can be read as day/month or month/day` };
  }
  return null;
}
// A day and a month with no year ("12 March", "March 12"). "may" counts as a month only when written "May".
function dayMonth(text) {
  const t = String(text);
  const isMonth = (w) => w.toLowerCase() !== 'may' || w === 'May';
  let m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE}\\b`, 'i').exec(t);
  if (m && isMonth(m[2]) && +m[1] >= 1 && +m[1] <= 31) return { mo: MON[m[2].toLowerCase().slice(0, 3)], d: +m[1], at: m.index, len: m[0].length };
  m = new RegExp(`\\b${MON_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])`, 'i').exec(t);
  if (m && isMonth(m[1]) && +m[2] >= 1 && +m[2] <= 31) return { mo: MON[m[1].toLowerCase().slice(0, 3)], d: +m[2], at: m.index, len: m[0].length };
  return null;
}
// Four digits that are a year, not a clock time written "2030 hrs".
const yearsIn = (text) => [...new Set([...String(text).matchAll(/\b((?:19|20)\d{2})\b(?!\s*(?:hrs|hours|h)\b)/gi)].map((m) => +m[1]))];
// Words that point at a time this reader does not turn into a date.
const VAGUE = /\b((?:mon|tues|wednes|thurs|fri|satur|sun)day|last night|tonight|this (?:morning|afternoon|evening|week|weekend)|last weekend|the other day|recently|lately|ago)\b/i;

const fmtUtc = (d) => `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
const MONTH_NAMES = 'January February March April May June July August September October November December'.split(' ');
const fmtDay = (d) => `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export { fmtUtc };

// The time a question asks about: an instant, a whole day, a whole month, a span, or now.
export function readWhen(text, { now = new Date() } = {}) {
  const t = String(text || '').trim();
  if (!t) return { kind: 'now', start: now, end: now, label: `now (${fmtUtc(now)})`, zone: 'UTC', assumed_utc: false };
  const zone = zoneIn(t);
  const note = (start) => {
    if (!zone.stated) return { zone: 'UTC', assumed_utc: true };
    const min = zone.iana ? zoneOffsetMin(zone.iana, +start) : zone.min;
    const sign = min < 0 ? '-' : '+';
    const off = `UTC${sign}${Math.floor(Math.abs(min) / 60)}${Math.abs(min) % 60 ? `:${String(Math.abs(min) % 60).padStart(2, '0')}` : ''}`;
    return { zone: min === 0 ? 'UTC' : `${zone.label} (read as ${off})`, assumed_utc: false };
  };
  // a span between two dates
  const span = /\b(?:between|from)\s+(.{6,60}?)\s+(?:and|to|until|through)\s+(.{6,60})/i.exec(t);
  if (span) {
    const b = oneDate(span[2]);
    // "between 1 March and 5 March 2026": the first date takes the year of the second
    const bare = b && !b.unclear && !oneDate(span[1]) ? dayMonth(span[1]) : null;
    const a = bare ? { ...bare, y: b.y } : oneDate(span[1]);
    if (a && b && !a.unclear && !b.unclear && validDay(a.y, a.mo, a.d) && validDay(b.y, b.mo, b.d)) {
      const ca = clockIn(span[1].slice(a.at + a.len)) || clockIn(span[1].slice(0, a.at));
      const cb = clockIn(span[2].slice(b.at + b.len)) || clockIn(span[2].slice(0, b.at));
      const start = toUtc(a.y, a.mo, a.d, ca ? ca.h : 0, ca ? ca.mi : 0, zone);
      const end = cb ? toUtc(b.y, b.mo, b.d, cb.h, cb.mi, zone) : toUtc(b.y, b.mo, b.d + 1, 0, 0, zone);
      if (end > start) return { kind: 'span', start, end, label: `${fmtUtc(start)} to ${fmtUtc(end)}`, ...note(start) };
    }
  }
  // a date, with a clock time just after or just before it
  const dated = (d, extra = {}, said = '') => {
    if (!validDay(d.y, d.mo, d.d)) return { kind: 'unclear', why: 'the date does not exist' };
    const after = t.slice(d.at + d.len, d.at + d.len + 28), before = t.slice(Math.max(0, d.at - 28), d.at);
    const c = clockIn(after) || clockIn(before);
    if (c) { const start = toUtc(d.y, d.mo, d.d, c.h, c.mi, zone); return { kind: 'instant', start, end: start, label: `${fmtUtc(start)}${said}`, ...note(start), ...extra }; }
    const start = toUtc(d.y, d.mo, d.d, 0, 0, zone), end = toUtc(d.y, d.mo, d.d + 1, 0, 0, zone);
    return { kind: 'day', start, end, label: `${zone.stated && (zone.iana || zone.min) ? `${fmtDay(new Date(Date.UTC(d.y, d.mo, d.d)))} ${zone.label} (${fmtUtc(start)} to ${fmtUtc(end)})` : `${fmtDay(start)} (UTC day)`}${said}`, ...note(start), ...extra };
  };
  const d = oneDate(t);
  if (d && d.unclear) return { kind: 'unclear', why: d.unclear };
  if (d) return dated(d);
  let m = new RegExp(`\\b${MON_RE}\\.?,?\\s+(\\d{4})\\b`, 'i').exec(t) || /\b(\d{4})-(\d{2})\b(?!-)/.exec(t);
  if (m) {
    const y = /^\d{4}$/.test(m[1]) ? +m[1] : +m[2];
    const mo = /^\d{4}$/.test(m[1]) ? +m[2] - 1 : MON[m[1].toLowerCase().slice(0, 3)];
    if (mo >= 0 && mo <= 11) {
      const start = toUtc(y, mo, 1, 0, 0, zone), end = toUtc(y, mo + 1, 1, 0, 0, zone);
      return { kind: 'month', start, end, label: `${MONTH_NAMES[mo]} ${y}`, ...note(start) };
    }
  }
  const years = yearsIn(t);
  // a day and month with no year: the year written elsewhere in the question, else the most recent such date
  const dm = dayMonth(t);
  if (dm) {
    if (years.length > 1) return { kind: 'unclear', why: 'a day and month are given with more than one year' };
    if (years.length === 1) return dated({ ...dm, y: years[0] });
    let y = now.getUTCFullYear();
    for (let i = 0; i < 9 && (!validDay(y, dm.mo, dm.d) || +toUtc(y, dm.mo, dm.d, 0, 0, zone) > +now); i++) y--;
    return dated({ ...dm, y }, { assumed_year: y }, ` (no year was given; read as ${y})`);
  }
  // today's date in the zone given
  const local = (deltaDays = 0) => {
    const l = new Date(+now + (zone.iana ? zoneOffsetMin(zone.iana, +now) : zone.min) * 60000);
    return { y: l.getUTCFullYear(), mo: l.getUTCMonth(), d: l.getUTCDate() + deltaDays };
  };
  const wholeDay = (p) => {
    const start = toUtc(p.y, p.mo, p.d, 0, 0, zone), end = toUtc(p.y, p.mo, p.d + 1, 0, 0, zone);
    return { kind: 'day', start, end, label: zone.stated && (zone.iana || zone.min) ? `${fmtDay(new Date(Date.UTC(p.y, p.mo, p.d)))} ${zone.label} (${fmtUtc(start)} to ${fmtUtc(end)})` : `${fmtDay(start)} (UTC day)`, ...note(start) };
  };
  const soFar = (start, what) => ({ kind: 'span', start, end: now, label: `${what} (${fmtUtc(start)} to ${fmtUtc(now)})`, ...note(start) });
  const back = (n, unit, what) => { const start = new Date(+now - n * unit); return { kind: 'span', start, end: now, label: `${what} (${fmtUtc(start)} to ${fmtUtc(now)})`, zone: 'UTC', assumed_utc: false }; };
  m = /\b(?:last|past|previous)\s+(\d{1,3})\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\b/i.exec(t);
  if (m) {
    const n = Number(m[1]);
    return back(n, /^m/i.test(m[2]) ? 60000 : /^h/i.test(m[2]) ? 3600000 : /^d/i.test(m[2]) ? 86400000 : 7 * 86400000, `the last ${n} ${m[2].toLowerCase()}`);
  }
  m = /\b(\d{1,3})\s*(minutes?|mins?|hours?|hrs?|days?)\s+ago\b/i.exec(t);
  if (m) {
    const n = Number(m[1]);
    if (/^d/i.test(m[2])) return wholeDay(local(-n));
    const start = new Date(+now - n * (/^h/i.test(m[2]) ? 3600000 : 60000));
    return { kind: 'instant', start, end: start, label: `${fmtUtc(start)} (${n} ${m[2].toLowerCase()} ago)`, zone: 'UTC', assumed_utc: false };
  }
  m = /\b(?:the\s+)?day before yesterday\b|\byesterday\b|\btoday\b/i.exec(t);
  if (m) {
    const p = local(/before/i.test(m[0]) ? -2 : /yesterday/i.test(m[0]) ? -1 : 0);
    const c = clockIn(t);
    if (c) { const start = toUtc(p.y, p.mo, p.d, c.h, c.mi, zone); return { kind: 'instant', start, end: start, label: fmtUtc(start), ...note(start) }; }
    return /today/i.test(m[0]) ? soFar(toUtc(p.y, p.mo, p.d, 0, 0, zone), 'today so far') : wholeDay(p);
  }
  if (/\b(?:last|past|previous)\s+week\b/i.test(t)) return back(7, 86400000, 'the last 7 days');
  if (/\bpast\s+month\b/i.test(t)) return back(30, 86400000, 'the last 30 days');
  if (/\bpast\s+year\b/i.test(t)) return back(365, 86400000, 'the last 365 days');
  if (/\b(?:last|previous)\s+month\b/i.test(t)) {
    const p = local();
    const start = toUtc(p.y, p.mo - 1, 1, 0, 0, zone), end = toUtc(p.y, p.mo, 1, 0, 0, zone), shown = new Date(Date.UTC(p.y, p.mo - 1, 1));
    return { kind: 'month', start, end, label: `${MONTH_NAMES[shown.getUTCMonth()]} ${shown.getUTCFullYear()}`, ...note(start) };
  }
  if (/\bthis\s+month\b/i.test(t)) { const p = local(); return soFar(toUtc(p.y, p.mo, 1, 0, 0, zone), 'this month so far'); }
  if (/\bthis\s+year\b/i.test(t)) { const p = local(); return soFar(toUtc(p.y, 0, 1, 0, 0, zone), 'this year so far'); }
  m = /\b(?:last|previous)\s+year\b/i.test(t) ? [null, local().y - 1] : /\b(?:in|during|throughout|for|of)\s+((?:19|20)\d{2})\b(?!\s*(?:hrs|hours|h)\b)/i.exec(t);
  if (m) {
    const y = +m[1], start = toUtc(y, 0, 1, 0, 0, zone), end = toUtc(y + 1, 0, 1, 0, 0, zone);
    return { kind: 'span', start, end, label: `${y} (${fmtUtc(start)} to ${fmtUtc(end)})`, ...note(start) };
  }
  // Anything left that points at a time is not quietly read as "now".
  m = VAGUE.exec(t);
  if (m) return { kind: 'unclear', why: `"${m[0]}" is not a date this record can be read at` };
  if (years.length && /(?:^|[^\d.,:/-])\d{1,2}(?:[^\d:%]|$)/.test(t.replace(/\b(?:19|20)\d{2}\b/g, ' '))) return { kind: 'unclear', why: `a date with the year ${years[0]} is written in a form that cannot be read` };
  if (clockIn(t)) return { kind: 'unclear', why: 'a clock time is given without a date' };
  return { kind: 'now', start: now, end: now, label: `now (${fmtUtc(now)})`, zone: 'UTC', assumed_utc: false };
}

const NOW_WORDS = /\b(now|current(ly)?|present|latest|live|this moment|the moment)\b/i;
// A time given in its own field. Text that is not a time is never quietly read as "now".
export function readParam(value, { now = new Date() } = {}) {
  const v = String(value ?? '').trim();
  if (/^\d{10}$/.test(v) || /^\d{13}$/.test(v)) { const at = new Date(Number(v) * (v.length === 10 ? 1000 : 1)); return { kind: 'instant', start: at, end: at, label: fmtUtc(at), zone: 'UTC', assumed_utc: false }; }
  const w = readWhen(v, { now });
  if (v && w.kind === 'now' && !NOW_WORDS.test(v)) return { kind: 'unclear', why: `"${v.slice(0, 40)}" is not a time that can be read` };
  return w;
}
// A field filled with a stand-in ("N/A", "none") is a field left empty.
const BLANK = /^(n\/?a|none|null|undefined|nil|unspecified|not (specified|given|stated|applicable|provided)|unknown|-+|\?+|any|all|everywhere|\.+)$/i;
const clean = (v) => { const x = String(v ?? '').trim(); return BLANK.test(x) ? '' : x; };

// ---------- reading the record
const ms = (v) => (v ? Date.parse(v) : null);
const RANK = { disruption: 3, SERVICE_OUTAGE: 3, critical: 3, major: 2, degradation: 2, SERVICE_DISRUPTION: 2, minor: 1, informational: 0, SERVICE_INFORMATION: 0, none: 0 };
const rank = (e) => Math.max(RANK[e.impact] ?? 0, RANK[e.status_impact] ?? 0, (e.outage_windows || []).length ? 3 : 0);

// A read of a provider's page a few minutes before the time asked still speaks for that time.
const READ_SLACK_MS = 10 * 60000;
// A stated time this close to the present is a question about now.
const NEAR_MS = 30 * 60000;
const MAX_PROVIDERS = 6;
const DAY_MS = 86400000;

// An incident as it stood at the cut-off: posts made later are dropped, and an end reached later is not yet known.
function asKnownAt(e, cut) {
  if (cut == null) return e;
  const pub = ms(e.published_at);
  if (pub == null || pub > cut) return null;
  const posts = (e.posts || []).filter((p) => ms(p.at) <= cut);
  // a stated time can be written down later than it says: it counts as known only once it was written
  const known = (stated, written) => stated != null && ms(stated) <= cut && (written == null || ms(written) <= cut);
  const ended = known(e.end, e.end_posted_at);
  return {
    ...e, posts, end: ended ? e.end : null,
    outage_windows: (e.outage_windows || []).filter((w) => known(w.start, w.start_posted_at)).map((w) => (w.end == null || known(w.end, w.end_posted_at) ? w : { ...w, end: null })),
    cut_off: true,
  };
}
// The latest moment an incident with no end was seen still open on the provider's page.
const lastSeenOpen = (e, rec) => ms(e.read_at) || ms(rec.checked_at) || Date.now();
// At a cut-off an incident counts as open up to the cut-off, but never past the last time it was seen open.
const knownOpenUntil = (e, rec, cut) => (cut != null ? Math.min(cut, lastSeenOpen(e, rec) + READ_SLACK_MS) : lastSeenOpen(e, rec));

function overlaps(e, rec, from, to, cut) {
  const s = ms(e.start);
  if (s == null) return false;
  const en = e.end ? ms(e.end) : knownOpenUntil(e, rec, cut) + (cut != null ? 0 : READ_SLACK_MS);
  return s <= to && en >= from;
}
function outageMarked(e, from, to, cut) {
  return (e.outage_windows || []).some((w) => ms(w.start) <= to && (w.end ? ms(w.end) : (cut ?? Infinity)) >= from);
}
function brief(e, rec, from, to, cut, scope) {
  const open = !e.end;
  const last = (e.posts || [])[e.posts.length - 1];
  return {
    id: e.id, title: e.title, impact: e.impact || (e.review ? 'not stated (published review)' : null),
    started: e.start, ended: e.end,
    state: open ? (cut != null ? 'open at the cut-off' : e.gone_by ? `open when last read (${fmtUtc(new Date(lastSeenOpen(e, rec)))}); the provider's page no longer listed it by ${fmtUtc(new Date(ms(e.gone_by)))} and gave no end time` : `still open when last read (${fmtUtc(new Date(lastSeenOpen(e, rec)))})`) : from === to ? 'open at that time' : ms(e.end) <= to ? 'ended within that time' : 'still open at the end of that time',
    outage_marked: outageMarked(e, from, to, cut),
    first_published: e.published_at, latest_post: last ? { at: last.at, status: last.status } : null,
    services: (e.services || []).slice(0, 5), services_count: (e.services || []).length,
    regions: (e.regions || []).slice(0, 8), scope, url: e.url,
  };
}

const LIVE_TTL_MS = 60000;
const liveCache = new Map();
// The provider's own page read now, for a question about now: the stored record is up to an hour old.
export async function liveOpen(v, { fetchImpl = globalThis.fetch } = {}) {
  if (!v || v.source !== 'statuspage' || !v.host) return null;
  const hit = liveCache.get(v.vendor);
  if (hit && Date.now() - hit.at < LIVE_TTL_MS) return hit.value;
  let value = null;
  try {
    const res = await fetchImpl(`https://${v.host}/api/v2/incidents/unresolved.json`, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/json' } });
    if (res.ok) {
      const j = await res.json();
      value = { read_at: new Date().toISOString(), incidents: (j.incidents || []).filter((i) => !i.scheduled_for && i.status !== 'scheduled').map((i) => statuspageEvent(v, i, null, new Date().toISOString())) };
    }
  } catch { value = null; }
  liveCache.set(v.vendor, { at: Date.now(), value });
  return value;
}

function recordFor(id) {
  const v = info(id);
  const rec = readStatus(id);
  return { v, rec };
}
const notHeld = (v, id, tail) => (NOT_KEPT[id] ? `Not known here: ${v.name} does not allow its status history to be used in a paid service, so no record of it is held. Its own page is ${NOT_KEPT[id][1]}. ${tail}` : `No record is held for ${v ? v.name : id}. ${tail}`);
const heldNames = () => PROVIDERS.filter((v) => readStatus(v.vendor)).map((v) => v.name);
const CAUSE = 'A provider incident at the same time is not, by itself, evidence that it caused another organisation\'s incident.';

function askOf(q) {
  const question = String(q.question || q.query || q.prompt || q.q || '').slice(0, 2000);
  return { question, provider: clean(q.provider || q.vendor || q.service), region: clean(q.region || q.location), at: clean(q.at || q.time || q.when || q.date), asOf: clean(q.as_of || q.asof || q.cutoff), since: clean(q.since), component: clean(q.component || q.product) };
}

// One provider, one time: what its own record shows.
function oneRecordAt({ v, rec, when, cut, place, live }) {
  const name = v.name;
  const base = { provider: name, provider_id: v.vendor, status_page: rec.status_page, record: { from: rec.record_from, checked_at: live ? live.read_at : rec.checked_at, source: rec.status_page, basis: 'the provider\'s own published record', note: RECORD_NOTE[rec.source] || RECORD_NOTE.statuspage } };
  const from = +when.start, to = +when.end;
  const where = place ? ` for ${place.label}${place[rec.source] && place[rec.source].length && place.label.toLowerCase() !== place[rec.source][0].toLowerCase() ? ` (${place[rec.source].join(', ')})` : ''}` : '';
  const recFrom = ms(rec.record_from), checked = ms(live ? live.read_at : rec.checked_at);
  if (place && !place.free && (rec.source === 'aws' || rec.source === 'gcp' || rec.source === 'azure') && !place[rec.source].length) {
    return { ...base, status: 'region_not_recognised', incident_reported: null, outage_marked: null, incidents: [], incident_count: 0, answer: `${name} has no region matching "${place.label}" in this record, so nothing is reported for it. No status is guessed.` };
  }
  if (recFrom != null && to < recFrom) {
    return { ...base, status: 'outside_record', incident_reported: null, outage_marked: null, incidents: [], incident_count: 0, answer: `Not known: the ${name} record held starts ${fmtUtc(new Date(recFrom))}, after the time asked (${when.label}). No status is guessed.` };
  }
  if (checked != null && from > checked + READ_SLACK_MS) {
    return { ...base, status: 'after_last_read', incident_reported: null, outage_marked: null, incidents: [], incident_count: 0, answer: `Not known: the time asked (${when.label}) is after the last read of ${name}'s status page (${fmtUtc(new Date(checked))}). No status is guessed.` };
  }
  const pool = live ? live.incidents : rec.incidents;
  const picked = { named: [], global: [], unstated: [], any: [] };
  let maintenance = 0, hiddenReviews = 0;
  const unconfirmed = [];
  const reports = [];
  for (const raw of rec.incidents) {
    if (!raw.retroactive || raw.start || raw.scheduled) continue;
    const pub = ms(raw.published_at), filed = ms(raw.filed_under);
    if (cut != null && (pub == null || pub > cut)) continue;
    if (![pub, filed].some((t) => t != null && t >= from - DAY_MS && t <= to + DAY_MS)) continue;
    if (scopeOf(rec.source, raw, place) !== 'other') reports.push(raw);
  }
  for (const raw of pool) {
    if (raw.retroactive && !raw.start) continue;
    if (cut != null && raw.published_at == null && raw.start && overlaps(raw, rec, from, to, null)) { hiddenReviews++; continue; }
    const e = asKnownAt(raw, cut);
    if (!e) continue;
    if (!overlaps(e, rec, from, to, cut)) {
      // open when its page was last read, and the time asked is after that read: the record cannot say either way
      const sc = scopeOf(rec.source, e, place);
      // once the provider's page had stopped listing it, it is not carried as open
      const gone = ms(raw.gone_by);
      if (!raw.end && !e.scheduled && ms(e.start) != null && ms(e.start) <= to && (sc === 'named' || sc === 'any') && !(gone != null && from >= gone)) unconfirmed.push(e);
      continue;
    }
    if (e.scheduled) { maintenance++; continue; }
    const s = scopeOf(rec.source, e, place);
    if (picked[s]) picked[s].push(e);
  }
  // With a region asked, only incidents that name it answer the question. A global incident is reported apart:
  // the provider did not tie it to any region, so it is never presented as an incident in that region.
  const byRank = (a, b) => rank(b) - rank(a) || String(a.start).localeCompare(String(b.start));
  const main = (place ? (picked.named.length ? picked.named : picked.global) : picked.any).sort(byRank);
  const globalOnly = Boolean(place) && !picked.named.length && picked.global.length > 0;
  const scopeName = (e) => (!place ? null : picked.named.includes(e) ? 'names this region' : 'global, not tied to a region');
  const incidents = main.slice(0, 5).map((e) => brief(e, rec, from, to, cut, scopeName(e)));
  const marked = main.some((e) => outageMarked(e, from, to, cut));
  const unreadable = rec.source === 'azure' ? rec.incidents.filter((e) => !e.start).length : 0;
  const cutNote = cut != null ? ` Only what ${name} had published by ${fmtUtc(new Date(cut))} is used; incident titles are as the provider words them today.` : '';
  const extra = [];
  if (place && picked.named.length && picked.global.length) extra.push(`${picked.global.length} global incident${picked.global.length === 1 ? '' : 's'} not tied to any region ${picked.global.length === 1 ? 'was' : 'were'} also open`);
  if (picked.unstated.length && main.length) extra.push(`${picked.unstated.length} more incident${picked.unstated.length === 1 ? '' : 's'} at that time name${picked.unstated.length === 1 ? 's' : ''} no region and ${picked.unstated.length === 1 ? 'is' : 'are'} not counted for ${place.label}`);
  if (maintenance) extra.push(`${maintenance} maintenance window${maintenance === 1 ? '' : 's'} overlapped and ${maintenance === 1 ? 'is' : 'are'} kept apart`);
  if (unreadable) extra.push(`${unreadable} Azure review${unreadable === 1 ? '' : 's'} in the record ${unreadable === 1 ? 'has' : 'have'} no machine-readable time window and cannot be placed in time`);
  if (hiddenReviews) extra.push('reviews that Azure published after the event are left out, because the record does not show when each one was published');
  if (recFrom != null && from < recFrom) extra.push(`the record starts ${fmtUtc(new Date(recFrom))}, so the earlier part of the time asked is not covered`);
  const span = `The record held runs from ${fmtUtc(new Date(recFrom))} to ${fmtUtc(new Date(checked))}`;
  if (reports.length && (main.length || unconfirmed.length || picked.unstated.length)) extra.push(`${reports.length} report${reports.length === 1 ? '' : 's'} ${name} posted after the fact near that time ${reports.length === 1 ? 'is' : 'are'} not placed in time ("${reports[0].title}")`);
  if (main.length && unconfirmed.length) extra.push(`${unconfirmed.length} more incident${unconfirmed.length === 1 ? ' was' : 's were'} still open when last read and ${unconfirmed.length === 1 ? 'is' : 'are'} not confirmed for the time asked`);
  const other = { global_not_tied_to_a_region: place ? picked.global.length : 0, region_not_stated: picked.unstated.length, maintenance: maintenance, ...(reports.length ? { reports_posted_after_the_fact: reports.length } : {}), ...(unreadable ? { reviews_without_a_time_window: unreadable } : {}) };
  const reportBrief = (e) => ({ id: e.id, title: e.title, impact: e.impact, filed_under: e.filed_under, posted: e.published_at, text: e.summary, services: (e.services || []).slice(0, 5), url: e.url });
  const tail = `${extra.length ? ` Also: ${extra.join('; ')}.` : ''}${cutNote}`;
  if (!main.length && !unconfirmed.length && !picked.unstated.length && reports.length) {
    const r = reports.sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)))[0];
    return {
      ...base, status: 'report_posted_after_the_fact', incident_reported: null, outage_marked: null,
      incidents: [], reports: reports.slice(0, 3).map(reportBrief), incident_count: 0, other,
      answer: `${name} had no incident open on its status page${where} at ${when.label}, but it posted ${reports.length} report${reports.length === 1 ? '' : 's'} after the fact near that time: "${r.title}", filed under ${fmtUtc(new Date(ms(r.filed_under)))} and posted ${fmtUtc(new Date(ms(r.published_at)))}.${r.summary ? ` ${name}'s text: "${r.summary}${r.summary.length >= 400 ? '...' : ''}"` : ''} The times of the trouble are only in that text, so the report is not placed in time here and no status is guessed. This is ${name}'s own published record, not an independent measurement. ${CAUSE}${tail}`.replace(/\s+/g, ' ').trim(),
    };
  }
  if (!main.length && unconfirmed.length) {
    const u = unconfirmed.sort(byRank)[0];
    const read = fmtUtc(new Date(lastSeenOpen(u, rec)));
    return {
      ...base, status: 'open_incident_not_confirmed', incident_reported: null, outage_marked: null,
      incidents: unconfirmed.slice(0, 3).map((e) => brief(e, rec, from, to, cut, place ? 'names this region' : null)), incident_count: 0, other,
      answer: `Not known: ${name} had an incident${where} open from ${fmtUtc(new Date(ms(u.start)))} ("${u.title}") that was still open when its page was last read (${read}). The record does not show whether it was still open at ${when.label}. No status is guessed.${tail}`.replace(/\s+/g, ' ').trim(),
    };
  }
  if (!main.length) {
    const status = picked.unstated.length ? 'incident_published_region_not_stated' : 'no_incident_published';
    const lead = picked.unstated.length
      ? `${name} published no incident naming ${place.label} covering ${when.label}, but ${picked.unstated.length} incident${picked.unstated.length === 1 ? '' : 's'} at that time name${picked.unstated.length === 1 ? 's' : ''} no region: "${picked.unstated[0].title}".`
      : `${name} published no incident${where} covering ${when.label}.`;
    return {
      ...base, status, incident_reported: picked.unstated.length ? null : false, outage_marked: null,
      incidents: picked.unstated.slice(0, 3).map((e) => brief(e, rec, from, to, cut, 'region not stated')), incident_count: 0, other,
      answer: `${lead} ${span}. No published incident is not proof the service worked for every customer.${tail}`.replace(/\s+/g, ' ').trim(),
    };
  }
  const top = incidents[0];
  const dur = top.ended ? `${fmtUtc(new Date(ms(top.started)))} to ${fmtUtc(new Date(ms(top.ended)))}` : `from ${fmtUtc(new Date(ms(top.started)))}, ${top.state}`;
  const svc = top.services_count ? ` (${top.services.slice(0, 2).join(', ')}${top.services_count > 2 ? ` and ${top.services_count - 2} more` : ''})` : '';
  const level = top.outage_marked ? ', marked by the provider as an outage' : top.impact && !/not stated/.test(top.impact) ? `, impact "${top.impact}"` : '';
  const lead = globalOnly
    ? `${name} published no incident naming ${place.label} covering ${when.label}, but ${main.length} global incident${main.length === 1 ? '' : 's'} not tied to any region ${main.length === 1 ? 'was' : 'were'} open`
    : `${name} published ${main.length} incident${main.length === 1 ? '' : 's'}${where} covering ${when.label}`;
  return {
    ...base, status: globalOnly ? 'global_incident_published' : 'incident_published', incident_reported: true, region_named: place ? !globalOnly : null, outage_marked: marked,
    incidents, ...(reports.length ? { reports: reports.slice(0, 3).map(reportBrief) } : {}), incident_count: main.length, other,
    answer: `${lead}: "${top.title}"${svc}, ${dur}${level}.${main.length > 1 ? ` ${main.length - 1} more ${main.length === 2 ? 'is' : 'are'} listed.` : ''} This is ${name}'s own published record, not an independent measurement. ${CAUSE}${tail}`.replace(/\s+/g, ' ').trim(),
  };
}

// Miner answer: the provider's own record at a time.
export async function recordAt(q, { now = new Date(), live = liveOpen } = {}) {
  const ask = askOf(q);
  const place = findPlace(ask.question, ask.region);
  let ids = findProviders(ask.question, ask.provider);
  if (!ids.length && place && place.implies) ids = [place.implies];
  const when = ask.at ? readParam(ask.at, { now }) : readWhen(ask.question, { now });
  const cutWhen = ask.asOf ? readParam(ask.asOf, { now }) : null;
  const shell = { question: ask.question || null, time: when.kind === 'unclear' ? null : { from: when.start.toISOString(), to: when.end.toISOString(), read_as: when.label, zone: when.zone }, region: place ? place.label : null, as_of: null };
  if (!ids.length) {
    return { ...shell, status: 'provider_not_named', incident_reported: null, outage_marked: null, is_up: null, incidents: [], incident_count: 0, held: heldNames(), answer: `No provider held in this record is named in the question. Held: ${heldNames().join(', ')}. No status is guessed.` };
  }
  if (when.kind === 'unclear' || (cutWhen && cutWhen.kind === 'unclear')) {
    const why = when.kind === 'unclear' ? when.why : cutWhen.why;
    return { ...shell, status: 'time_not_clear', incident_reported: null, outage_marked: null, is_up: null, incidents: [], incident_count: 0, answer: `The time cannot be read safely: ${why}. Give it as YYYY-MM-DD HH:MM with a time zone. No status is guessed.` };
  }
  // A cut-off that is now is not a replay, and a cut-off still to come hides nothing that is held.
  const cutIsNow = Boolean(cutWhen) && +cutWhen.start - NEAR_MS <= +now && +now <= +cutWhen.end + NEAR_MS;
  const cutAhead = Boolean(cutWhen) && +cutWhen.start - NEAR_MS > +now;
  const cut = cutWhen && !cutIsNow && !cutAhead ? +cutWhen.end : null;
  // a cut-off with no other time asks about the cut-off moment itself
  const at = cutWhen && !cutIsNow && !ask.at && when.kind === 'now' ? { ...cutWhen, start: cutWhen.end, end: cutWhen.end, kind: 'instant', label: fmtUtc(cutWhen.end) } : when;
  if (cut != null && +at.start > cut) {
    return { ...shell, as_of: new Date(cut).toISOString(), status: 'time_after_cut_off', incident_reported: null, outage_marked: null, is_up: null, incidents: [], incident_count: 0, answer: `The time asked (${at.label}) is after the cut-off (${fmtUtc(new Date(cut))}), so nothing about it was published yet. No status is guessed.` };
  }
  const parts = [];
  const skipped = ids.slice(MAX_PROVIDERS).map((id) => (info(id) || {}).name || id);
  for (const id of ids.slice(0, MAX_PROVIDERS)) {
    const { v, rec } = recordFor(id);
    if (!v || !rec) { parts.push({ provider: v ? v.name : id, provider_id: id, status: 'provider_not_held', incident_reported: null, outage_marked: null, incidents: [], incident_count: 0, ...(NOT_KEPT[id] ? { status_page: NOT_KEPT[id][1] } : {}), answer: notHeld(v, id, 'No status is guessed.') }); continue; }
    const liveNow = at.kind === 'now' && cut == null ? await live(v) : null;
    // "now" with no live read of the page is answered as of the last read, and says so
    const last = rec.checked_at ? new Date(rec.checked_at) : now;
    const readNow = liveNow ? new Date(liveNow.read_at) : null;
    const asked = at.kind !== 'now' ? at
      : readNow ? { ...at, start: readNow, end: readNow, label: `now (${v.name}'s status page read ${fmtUtc(readNow)})` }
        : { ...at, start: last, end: last, label: `the last read of ${v.name}'s status page (${fmtUtc(last)})` };
    parts.push(oneRecordAt({ v, rec, when: asked, cut, place, live: liveNow }));
  }
  // the answer leads with a provider that had an incident, then one whose state is not known, then the rest
  const order = (p) => (p.incident_reported === true ? 0 : p.incident_reported == null ? 1 : 2);
  parts.sort((a, b) => order(a) - order(b));
  const first = parts.find((p) => p.status === 'incident_published') || parts.find((p) => p.incident_reported === true) || parts.find((p) => p.incident_reported == null) || parts[0];
  const any = parts.some((p) => p.incident_reported === true);
  const unknown = parts.every((p) => p.incident_reported == null);
  const out = {
    ...shell, time: { from: at.start.toISOString(), to: at.end.toISOString(), read_as: at.label, zone: at.zone },
    as_of: cut != null ? new Date(cut).toISOString() : null,
    provider: parts.length === 1 ? first.provider : parts.map((p) => p.provider).join(', '),
    status: first.status,
    region_named: first.region_named ?? null,
    incident_reported: any ? true : unknown ? null : parts.some((p) => p.incident_reported == null) ? null : false,
    outage_marked: parts.some((p) => p.outage_marked === true) ? true : any ? false : null,
    is_up: null, url: first.status_page || null,
    incidents: parts.length === 1 ? first.incidents : parts.flatMap((p) => (p.incidents || []).slice(0, 2).map((i) => ({ provider: p.provider, ...i }))),
    incident_count: parts.reduce((n, p) => n + (p.incident_count || 0), 0),
    ...(parts.some((p) => p.reports) ? { reports: parts.flatMap((p) => (p.reports || []).map((r) => (parts.length > 1 ? { provider: p.provider, ...r } : r))).slice(0, 3) } : {}),
    other: first.other, record: first.record,
    answer: parts.map((p) => p.answer).join(' '),
    caveat: CAUSE,
    ...(parts.length > 1 ? { providers: parts.map((p) => ({ provider: p.provider, status: p.status, incident_reported: p.incident_reported, incident_count: p.incident_count, record: p.record })) } : {}),
  };
  // "is_up" is false only where the provider itself marked an outage; no published incident is never turned into "up"
  if (out.outage_marked === true) out.is_up = false;
  if (at.assumed_utc && at.kind !== 'now') out.answer += ' No time zone was given, so the time was read as UTC.';
  else if (at.zone && at.zone !== 'UTC' && at.kind !== 'now') out.answer += ` The time was given in ${at.zone}.`;
  if (at.assumed_year) out.answer += ` No year was given, so the most recent such date (${at.assumed_year}) was used.`;
  if (skipped.length) { out.not_answered = skipped; out.answer += ` Not answered here: ${skipped.join(', ')}. Ask about ${skipped.length === 1 ? 'it' : 'them'} in a separate question.`; }
  return out;
}

export function recordView(a) {
  // status_code, latency_ms and error belong to a live check; a record answer carries them empty so every reply has the same fields
  const v = { provider: a.provider ?? null, region: a.region, time: a.time ? a.time.read_as : null, as_of: a.as_of, status: a.status, incident_reported: a.incident_reported, ...(a.region ? { region_named: a.region_named ?? null } : {}), outage_marked: a.outage_marked, is_up: a.is_up, url: a.url ?? null, status_code: null, latency_ms: null, error: null, answer: a.answer };
  if (a.incidents && a.incidents.length) v.incidents = a.incidents.slice(0, 3).map((i) => ({ ...(i.provider ? { provider: i.provider } : {}), title: i.title, started: i.started, ended: i.ended, state: i.state, impact: i.impact, regions: i.regions, url: i.url }));
  if (a.reports && a.reports.length) v.reports = a.reports.map((r) => ({ ...(r.provider ? { provider: r.provider } : {}), title: r.title, filed_under: r.filed_under, posted: r.posted, text: r.text, url: r.url }));
  v.incident_count = a.incident_count;
  if (a.record) v.record = { from: a.record.from, checked_at: a.record.checked_at, basis: a.record.basis };
  return v;
}

// ---------- how long past incidents lasted
const fmtDur = (min) => {
  if (min == null) return null;
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  const d = Math.floor(m / 1440), h = Math.round((m % 1440) / 60);
  return h === 24 ? `${d + 1} d` : `${d} d${h ? ` ${h} h` : ''}`;
};
export { fmtDur };
// nearest-rank percentile on a sorted list
const pct = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
// the usual median: the middle value, or the mean of the two middle values when the count is even
const mid = (sorted) => (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2);
const HORIZONS = [['over_1_hour', 60], ['over_4_hours', 240], ['over_24_hours', 1440], ['over_7_days', 10080], ['over_30_days', 43200]];

export function lengthStats(events) {
  const rows = events.map((e) => ({ e, min: (ms(e.end) - ms(e.start)) / 60000 })).filter((r) => Number.isFinite(r.min) && r.min >= 1);
  const sorted = rows.map((r) => r.min).sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return { n: 0 };
  const longest = rows.reduce((a, b) => (b.min > a.min ? b : a));
  const round = (x) => Math.round(x);
  return {
    n,
    shortest_minutes: round(sorted[0]), median_minutes: round(mid(sorted)), p75_minutes: n >= 4 ? round(pct(sorted, 75)) : null, p90_minutes: n >= 10 ? round(pct(sorted, 90)) : null, longest_minutes: round(sorted[n - 1]),
    ran_past: Object.fromEntries(HORIZONS.map(([k, lim]) => [k, { count: sorted.filter((x) => x > lim).length, share_pct: Math.round((sorted.filter((x) => x > lim).length / n) * 1000) / 10 }])),
    longest: { title: longest.e.title, started: longest.e.start, ended: longest.e.end, minutes: round(longest.min), url: longest.e.url },
  };
}

// What "length" means for each source, said with every figure.
const LENGTH_BASIS = {
  statuspage: 'from the start time the provider states to the time it marked the incident resolved',
  aws: 'from AWS\'s first post on the event to its last post',
  gcp: 'from the begin time to the end time Google states',
  azure: 'from the start to the end of the impact window stated in Azure\'s published review',
};
function oneHistory({ v, rec, place, cut, since, service, now }) {
  const name = v.name;
  const end = cut ?? ms(rec.checked_at) ?? +now;
  const recFrom = ms(rec.record_from);
  const firstStart = rec.incidents.map((e) => ms(e.start)).filter((x) => x != null).sort((a, b) => a - b)[0];
  if (since != null && since >= end) since = null; // the record held ends before the time asked about
  const from = Math.max(since ?? -Infinity, recFrom ?? firstStart ?? end);
  const base = { provider: name, provider_id: v.vendor, status_page: rec.status_page, window: { from: Number.isFinite(from) ? new Date(from).toISOString() : null, to: new Date(end).toISOString() }, record: { from: rec.record_from, checked_at: rec.checked_at, source: rec.status_page, basis: LENGTH_BASIS[rec.source] || LENGTH_BASIS.statuspage, note: RECORD_NOTE[rec.source] || RECORD_NOTE.statuspage } };
  if (place && !place.free && (rec.source === 'aws' || rec.source === 'gcp' || rec.source === 'azure') && !place[rec.source].length) {
    return { ...base, status: 'region_not_recognised', sample: { n: 0 }, answer: `${name} has no region matching "${place.label}" in this record, so no outage length is reported for it.` };
  }
  if (cut != null && recFrom != null && cut < recFrom) {
    return { ...base, status: 'outside_record', sample: { n: 0 }, answer: `Not known: the ${name} record held starts ${fmtUtc(new Date(recFrom))}, after the cut-off (${fmtUtc(new Date(cut))}).` };
  }
  // the product is matched as a whole word or phrase: "Actions" does not match "Transactions"
  const svcRe = service ? new RegExp(`(?<![A-Za-z0-9])${esc(String(service).slice(0, 60))}(?![A-Za-z0-9])`, 'i') : null;
  const inRegion = [], everywhere = [], globals = [];
  let openAtEnd = 0, unstated = 0, noWindow = 0, leftOut = 0, noLength = 0, unlisted = 0;
  for (const raw of rec.incidents) {
    if (raw.scheduled) continue;
    if (raw.retroactive && !raw.start) {
      const filed = ms(raw.filed_under), pub = ms(raw.published_at);
      const sc = scopeOf(rec.source, raw, place);
      if (filed != null && filed >= from && filed <= end && (cut == null || (pub != null && pub <= cut)) && (!svcRe || svcRe.test([...(raw.services || []), raw.title || ''].join(' | '))) && (sc === 'named' || sc === 'any')) noLength++;
      continue;
    }
    if (!raw.start) { noWindow++; continue; }
    if (cut != null && raw.published_at == null) { leftOut++; continue; }
    const e = asKnownAt(raw, cut);
    if (!e) continue;
    const s = ms(e.start);
    if (s < from || s > end) continue;
    if (svcRe && !svcRe.test([...(e.services || []), e.title || ''].join(' | '))) continue;
    const scope = scopeOf(rec.source, e, place);
    if (!e.end) {
      // no end on record: still open, or dropped from the provider's page without an end time
      const goneAt = ms(raw.gone_by);
      if (scope === 'named' || scope === 'any') { if (!raw.end && goneAt != null && (cut == null || cut >= goneAt)) unlisted++; else openAtEnd++; }
      continue;
    }
    // one post made after the fact gives no length: it is not a length of zero
    if (ms(e.end) - s < 60000) { if (scope === 'named' || scope === 'any') noLength++; continue; }
    everywhere.push(e);
    if (scope === 'named' || scope === 'any') inRegion.push(e);
    else if (scope === 'global') globals.push(e);
    else if (scope === 'unstated') unstated++;
  }
  const sample = lengthStats(inRegion);
  const marked = lengthStats(inRegion.filter((e) => (e.outage_windows || []).length));
  const where = place ? ` for ${place.label}${place[rec.source] && place[rec.source].length && place.label.toLowerCase() !== place[rec.source][0].toLowerCase() ? ` (${place[rec.source].join(', ')})` : ''}` : '';
  const what = `${svcRe ? `${service} ` : ''}incident${sample.n === 1 ? '' : 's'}`;
  const between = `between ${fmtDay(new Date(from))} and ${fmtDay(new Date(end))}`;
  const notes = [];
  if (openAtEnd) notes.push(`${openAtEnd} incident${openAtEnd === 1 ? ' was' : 's were'} still open at the end of the window and ${openAtEnd === 1 ? 'is' : 'are'} not in the figures`);
  if (unlisted) notes.push(`${unlisted} incident${unlisted === 1 ? '' : 's'} the provider's page stopped listing without giving an end time ${unlisted === 1 ? 'is' : 'are'} left out`);
  if (noLength) notes.push(`${noLength} incident${noLength === 1 ? ' was' : 's were'} posted after the fact with no length and ${noLength === 1 ? 'is' : 'are'} left out`);
  if (place && globals.length) notes.push(`${globals.length} global incident${globals.length === 1 ? '' : 's'} not tied to any region ${globals.length === 1 ? 'is' : 'are'} kept apart (median ${fmtDur(lengthStats(globals).median_minutes)})`);
  if (place && unstated) notes.push(`${unstated} incident${unstated === 1 ? '' : 's'} with no region stated ${unstated === 1 ? 'is' : 'are'} left out`);
  if (noWindow) notes.push(`${noWindow} review${noWindow === 1 ? '' : 's'} with no machine-readable time window ${noWindow === 1 ? 'is' : 'are'} left out`);
  if (leftOut) notes.push(`${leftOut} review${leftOut === 1 ? '' : 's'} ${leftOut === 1 ? 'is' : 'are'} left out of a cut-off answer because the record does not show when ${leftOut === 1 ? 'it was' : 'each was'} published`);
  if (cut != null) notes.push(`only incidents that ${name} had published and closed by ${fmtUtc(new Date(cut))} are counted`);
  const tail = notes.length ? ` Also: ${notes.join('; ')}.` : '';
  const kind = ' These are lengths of past published incidents, a historical frequency, not a forecast.';
  const counts = { still_open: openAtEnd, no_longer_listed_without_an_end: unlisted, posted_with_no_length: noLength, global_not_tied_to_a_region: place ? globals.length : 0, region_not_stated: place ? unstated : 0, without_time_window: noWindow };
  if (!sample.n) {
    const wider = place || svcRe ? lengthStats(everywhere) : { n: 0 };
    const ref = wider.n ? ` For reference only, across everything ${name} published in the same window: ${wider.n} incident${wider.n === 1 ? '' : 's'}, median ${fmtDur(wider.median_minutes)}, longest ${fmtDur(wider.longest_minutes)}. Other regions or services are not evidence about this one.` : '';
    return { ...base, status: 'no_incidents_in_scope', scope: { region: place ? place.label : null, service: service || null }, sample, ...(wider.n ? { wider_scope: { scope: `all ${name} incidents in the same window`, ...wider } } : {}), counts,
      answer: `${name} published no closed ${svcRe ? `${service} ` : ''}incident${where} ${between}, so there is no outage length to report for it.${ref}${tail}`.replace(/\s+/g, ' ').trim() };
  }
  const past = [['over_24_hours', '24 hours'], ['over_7_days', '7 days'], ['over_30_days', '30 days']].map(([k, l], i) => `${sample.ran_past[k].count || 'none'}${i ? '' : ' ran'} past ${l}`).join(', ');
  const p90 = sample.p90_minutes != null ? `, 9 in 10 ended within ${fmtDur(sample.p90_minutes)}` : sample.n < 10 ? ` (fewer than 10 incidents, so no 90th percentile is given)` : '';
  const mk = marked.n ? ` Of these, ${marked.n} ${marked.n === 1 ? 'was' : 'were'} marked by ${name} as an outage: median ${fmtDur(marked.median_minutes)}, longest ${fmtDur(marked.longest_minutes)}.` : '';
  return {
    ...base, status: 'history', scope: { region: place ? place.label : null, service: service || null },
    sample, ...(marked.n && marked.n !== sample.n ? { marked_as_outage: marked } : {}), ...(place && globals.length ? { global_incidents: lengthStats(globals) } : {}), counts,
    recent: [...inRegion].sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, 3).map((e) => ({ title: e.title, started: e.start, ended: e.end, minutes: Math.round((ms(e.end) - ms(e.start)) / 60000), url: e.url })),
    answer: `${name} published ${sample.n} closed ${what}${where} ${between}. Half ended within ${fmtDur(sample.median_minutes)} (the median)${p90}; the shortest ran ${fmtDur(sample.shortest_minutes)} and the longest ${fmtDur(sample.longest_minutes)} ("${sample.longest.title}", from ${fmtUtc(new Date(ms(sample.longest.started)))}). Of the ${sample.n}, ${past}.${mk}${kind} Length is measured ${LENGTH_BASIS[rec.source] || LENGTH_BASIS.statuspage}.${tail}`.replace(/\s+/g, ' ').trim(),
  };
}

// A product of the provider written right after the provider's name ("GitHub Actions", "Twilio SMS"), spelled as the
// provider's own page spells it. An ordinary word elsewhere in the question is never taken for a product.
function componentIn(text, v, rec) {
  const t = String(text || '');
  const re = (NAMES.find(([id]) => id === v.vendor) || [])[1];
  if (!re || !t) return '';
  const names = new Set();
  for (const e of rec.incidents) for (const x of e.services || []) { names.add(x); names.add(x.split(/,| - | \(/)[0].trim()); }
  const whole = (str, n) => str.startsWith(n) && !/[A-Za-z0-9]/.test(str[n.length] || '');
  let best = '';
  for (const m of t.matchAll(new RegExp(re.source, 'gi'))) {
    const from = t.slice(m.index), after = from.slice(m[0].length), gap = /^\s+/.exec(after);
    for (const n of names) {
      if (n.length < 3 || n.length <= best.length || ANY_PLACE.test(n)) continue;
      if ((gap && whole(after.slice(gap[0].length), n)) || (n.length > m[0].length && whole(from, n))) best = n;
    }
  }
  return best;
}

// Miner answer: lengths of a provider's past incidents.
export function outageHistory(q, { now = new Date() } = {}) {
  const ask = askOf(q);
  const place = findPlace(ask.question, ask.region);
  let ids = findProviders(ask.question, ask.provider);
  if (!ids.length && place && place.implies) ids = [place.implies];
  const shell = { question: ask.question || null, region: place ? place.label : null, as_of: null };
  if (!ids.length && ask.question && !HISTORY_WORDS.test(ask.question) && !RECORD_WORDS.test(ask.question)) return { ...shell, status: 'provider_not_named', sample: { n: 0 }, held: heldNames(), answer: 'NOT ASSESSED: the question gives no address to check, no provider held here and no complete set of readings to judge, so no health status is given. Send the address, or the reply (status code, time and its limit).' };
  if (!ids.length) return { ...shell, status: 'provider_not_named', sample: { n: 0 }, held: heldNames(), answer: `No provider held in this record is named in the question. Held: ${heldNames().join(', ')}. No figure is guessed.` };
  const cutWhen = ask.asOf ? readParam(ask.asOf, { now }) : null;
  const sinceWhen = ask.since ? readParam(ask.since, { now }) : null;
  if ((cutWhen && cutWhen.kind === 'unclear') || (sinceWhen && sinceWhen.kind === 'unclear')) {
    return { ...shell, status: 'time_not_clear', sample: { n: 0 }, answer: `The date cannot be read safely: ${(cutWhen && cutWhen.why) || sinceWhen.why}. Give it as YYYY-MM-DD. No figure is guessed.` };
  }
  // a cut-off at or after now hides nothing that is held, so it is not a replay
  const cut = cutWhen && +cutWhen.end < +now - NEAR_MS ? +cutWhen.end : null;
  // "in the last 30 days", "over the past week": the history is counted from that day on
  const LN = { a: 1, two: 2, three: 3, four: 4, six: 6, twelve: 12 }, span = /\b(?:last|past|previous)\s+(?:(\d{1,3}|two|three|four|six|twelve)\s+)?(day|week|fortnight|month|quarter|year)s?\b/i.exec(ask.question || ''), spanMs = span && !cutWhen ? (span[1] ? LN[span[1].toLowerCase()] ?? +span[1] : 1) * { day: 1, week: 7, fortnight: 14, month: 30, quarter: 90, year: 365 }[span[2].toLowerCase()] * 864e5 : null;
  const since = sinceWhen && sinceWhen.kind !== 'now' ? +sinceWhen.start : spanMs ? +now - spanMs : null;
  const parts = [];
  const skipped = ids.slice(MAX_PROVIDERS).map((id) => (info(id) || {}).name || id);
  for (const id of ids.slice(0, MAX_PROVIDERS)) {
    const { v, rec } = recordFor(id);
    if (!v || !rec) { parts.push({ provider: v ? v.name : id, provider_id: id, status: 'provider_not_held', sample: { n: 0 }, ...(NOT_KEPT[id] ? { status_page: NOT_KEPT[id][1] } : {}), answer: notHeld(v, id, 'No figure is guessed.') }); continue; }
    parts.push(oneHistory({ v, rec, place, cut, since, service: ask.component || componentIn(ask.question, v, rec), now }));
  }
  const first = parts.find((p) => p.status === 'history') || parts[0];
  return {
    ...shell, as_of: cut != null ? new Date(cut).toISOString() : null,
    provider: parts.length === 1 ? first.provider : parts.map((p) => p.provider).join(', '),
    status: first.status, url: first.status_page || null, healthy: null,
    scope: first.scope, window: first.window, sample: first.sample,
    ...(first.marked_as_outage ? { marked_as_outage: first.marked_as_outage } : {}),
    ...(first.wider_scope ? { wider_scope: first.wider_scope } : {}),
    counts: first.counts, recent: first.recent, record: first.record,
    answer: `${parts.map((p) => p.answer).join(' ')}${skipped.length ? ` Not answered here: ${skipped.join(', ')}. Ask about ${skipped.length === 1 ? 'it' : 'them'} in a separate question.` : ''}`,
    ...(skipped.length ? { not_answered: skipped } : {}),
    caveat: 'Past incident lengths describe what happened before; they do not say how long a new incident will last.',
    ...(parts.length > 1 ? { providers: parts.map((p) => ({ provider: p.provider, status: p.status, sample: p.sample, window: p.window })) } : {}),
  };
}

export function historyView(a) {
  const s = a.sample || { n: 0 };
  const v = { provider: a.provider ?? null, region: a.region, as_of: a.as_of, status: a.status, incidents_counted: s.n, median_minutes: s.median_minutes ?? null, p90_minutes: s.p90_minutes ?? null, longest_minutes: s.longest_minutes ?? null, ran_past: s.ran_past ?? null, healthy: null, url: a.url ?? null, status_code: null, latency_ms: null, content_type: null, answer: a.answer };
  if (s.longest) v.longest = { title: s.longest.title, started: s.longest.started, ended: s.longest.ended, url: s.longest.url };
  if (a.window) v.window = a.window;
  if (a.record) v.record = { from: a.record.from, checked_at: a.record.checked_at, basis: a.record.basis };
  return v;
}

// ---------- which path a miner question takes
const HISTORY_WORDS = /\b(how long|duration|lasted?|lasting|history|histor\w+|in the past|previous(ly)?|typical(ly)?|usual(ly)?|median|longest|on average|past (outages?|incidents?))\b/i;
const RECORD_WORDS = /\b(report(ing|ed|s)?|incidents?|status page|outages?|publish(ed|ing)?|acknowledg\w+|disruptions?|degrad\w+|announc\w+)\b/i;
const URL_RE = /\bhttps?:\/\/[^\s"'<>)]+/gi;
const HOST_RE = /\b((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24}))(?:[/:][^\s]*)?/gi;
// endings that look like a host but are file or product names ("Node.js", "report.pdf")
const NOT_A_TLD = new Set(['js', 'ts', 'jsx', 'tsx', 'py', 'rb', 'md', 'json', 'yaml', 'yml', 'txt', 'csv', 'html', 'css', 'php', 'exe', 'zip', 'pdf', 'png', 'jpg', 'log']);

// The addresses in a request, and the request with them taken out.
function addressesIn(text) {
  const found = [];
  let rest = String(text || '').replace(URL_RE, (m) => { found.push(m); return ' '; });
  rest = rest.replace(HOST_RE, (m, host, tld) => { if (NOT_A_TLD.has(tld.toLowerCase())) return m; found.push(m); return ' '; });
  rest = rest.replace(/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?![\d.])/g, (m) => { found.push(m); return ' '; });
  return { found, rest };
}

// A live check speaks only for now. When the question is about an earlier time, the answer says so.
export function pastNote(q, { now = new Date() } = {}) {
  const text = String(q.question || q.query || q.prompt || q.q || ''), given = clean(q.at || q.time || q.when || q.date);
  if (/\b(right now|currently|at the moment|as of now)\b/i.test(text)) return null;
  let w = given ? readParam(given, { now }) : readWhen(addressesIn(text).rest, { now });
  if (w.kind === 'unclear' && given) w = readWhen(addressesIn(text).rest, { now });
  if (w.kind === 'unclear' || w.kind === 'now' || +w.start > +now - NEAR_MS) return null;
  // one reading asked for ("one availability reading", "hit it once", "a liveness check", "current status code") is a live check
  const once = /\b(?:single|one|one-off|live|spot|quick|an?)\s+(?:availability\s+|uptime\s+|health\s+|liveness\s+)?(?:measurement|check|probe|test|request|reading|try|ping)\b|\b(?:once|liveness|live\s+check)\b|\bcurrent\b[^.?]{0,40}\b(?:status|code|latency|time|\d{4}-\d\d-\d\d)\b/i.test(text);
  const figure = !once && /\b(p\d{2}|percentile|mean|average|median|how available|availability|uptime (?:percent\w*|report)|over the last)\b/i.test(text);
  if (!figure && +w.end >= +now - NEAR_MS) return null;      // "today": the live check is inside the time asked
  // "was it up at that time?" is about then, and the reply says no reading from then is held; a reading asked for with a time
  // stamp beside it ("a liveness check, current 2026-11-25 17:35 UTC") is a live check, and the reply says when it was taken
  const then = /\b(?:was|were|did|had)\b/i.test(text);
  if (!figure && then) return { figure, text: `This check was made now (${fmtUtc(now)}), not at the time asked: no earlier measurement of this address is held.` };
  return { figure, text: figure ? `This check was made now (${fmtUtc(now)}), not at the time asked: no earlier measurement of this address is held, so the figure asked for cannot be given.` : `The reading was taken live at ${fmtUtc(now)}; it is not a reading from the earlier time written in the question.` };
}

// A past figure asked about an address that is not there now: being down today says nothing about that day, so the
// answer is that it is not known, never "down". A name under .example, .invalid or .test can have no public record at all.
export function unknownPast(q, view, { now = new Date() } = {}) {
  const text = String(q.question || q.query || q.prompt || q.q || ''), up = view.is_up ?? view.healthy;
  if (up !== false || !/does not resolve/.test(`${view.error || ''} ${view.answer || ''}`)) return null;
  const host = String(view.url || '').replace(/^https?:\/\//, '').replace(/[/:].*$/, ''), reserved = /\.(example|invalid|test)$/i.test(host);
  // a figure asked of a reserved name ("the mean handshake time for cdn.x.example") is not known, whatever the time asked
  const figure = /\b(mean|average|median|p\d{2}|percentile|how (?:many|much|long|available)|handshake|latency|response time|packet loss)\b/i.test(text);
  if (!pastNote(q, { now }) && !(reserved && figure)) return null;
  const w = readWhen(addressesIn(text).rest, { now }), when = w.start && w.kind !== 'unclear' && w.kind !== 'now' ? ` for ${new Date(+w.start).toISOString().slice(0, 10)}` : '';
  return { ...view, ...('is_up' in view ? { is_up: null } : {}), ...('healthy' in view ? { healthy: null } : {}), ...('verdict' in view ? { verdict: 'unknown' } : {}), status: 'no_measurement_held', error: null,
    answer: `Cannot be determined: no measurement of ${host}${when} is held, and the question gives no readings to work it out from. ${reserved ? 'Names with this ending are reserved for examples, so no public record of it exists. ' : 'The host name does not resolve now, which says nothing about that day. '}To get the figure, send the probe results for the time asked (time, region, passed or failed).` };
}

// Does the request ask for a live check of an address, rather than for a provider's record?
// A live request can only speak for now, so a replay, a past time or a history question about a held provider goes to
// the record. Everything else that carries an address is probed, exactly as the uptime and API health routes do.
export function wantsProbe(q, kind, { now = new Date() } = {}) {
  const text = String(q.question || q.query || q.prompt || q.q || '');
  const given = clean(q.url || q.endpoint || q.target || q.host);
  const { found, rest } = addressesIn(text);
  if (!given && !found.length) return false;
  const named = findProviders(rest, clean(q.provider || q.vendor)).length > 0;
  const hostNamed = findProviders([given, ...found].join(' ')).length > 0;
  // no held provider is named or addressed: the record could not answer, so the address is checked
  if (!named && !hostNamed) return true;
  // "now", today, or a clock time within half an hour of now is a question about now; a longer stretch that ends
  // now ("the last 7 days") is a question about the past
  const isPast = (value, fallback) => {
    let w = value ? readParam(value, { now }) : readWhen(fallback, { now });
    // a field that is not a time leaves the question's own words to say when
    if (w.kind === 'unclear' && value) w = readWhen(fallback, { now });
    if (w.kind === 'unclear' || w.kind === 'now') return false;
    return !(+w.start - NEAR_MS <= +now && +now <= +w.end + NEAR_MS) || +now - +w.start > 36 * 3600000;
  };
  const cutOff = clean(q.as_of || q.asof || q.cutoff);
  if (cutOff && isPast(cutOff, '')) return false;
  if (kind === 'history') return !(HISTORY_WORDS.test(rest) || clean(q.since));
  const past = isPast(clean(q.at || q.time || q.when || q.date), rest);
  if (past) return false;
  return !(named && RECORD_WORDS.test(rest));
}
