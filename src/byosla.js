// Bring your own SLA: a customer of an RPC provider (Alchemy, QuickNode, Infura) pastes the service-level section of
// their own order form. Plain code reads the uptime promise, the credit tiers, the claim deadline and any cap, each with
// the exact words it came from, and builds a rule card from them. Anything it cannot read for certain is refused with
// what it did read, never guessed. The card then goes through the same check as the hand-written ones (cards.js).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RPC_PROVIDERS, CHAIN_NAMES } from './vendors.js';
import { checkCard } from './cards.js';
import { deadlineIn } from './obligations.js';

export class SlaReadError extends Error { constructor(m, read = {}) { super(m); this.code = 'SLA_NOT_READ'; this.read = read; } }

const NUM = '(\\d{1,3}(?:\\.\\d+)?)';
const n = (x) => Number(x);
const MAX_TEXT = 40000;

export const normalizeSla = (text) => String(text || '').replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, MAX_TEXT);

// pieces of the text that end at a full stop, semicolon or line break: every quote is an exact substring of the text
function pieces(text) {
  const out = [];
  const re = /[^.;\n]+(?:\.(?=\d)[^.;\n]*)*[.;]?/g;
  let m;
  while ((m = re.exec(text))) { const s = m[0].trim(); if (s.length > 8) out.push(s); }
  return out;
}

function readThreshold(text) {
  const cands = pieces(text).filter((s) => /uptime|availab/i.test(s) && new RegExp(`${NUM}\\s*%`).test(s));
  const best = cands.find((s) => /commit|guarantee|at least|will (?:be|maintain|make)|target|no less than|of not less/i.test(s) && !/less than [\d.]+\s*%\s*(?:but|and)/i.test(s)) || null;
  if (!best) return null;
  const pct = [...best.matchAll(new RegExp(`${NUM}\\s*%`, 'g'))].map((m) => n(m[1])).find((x) => x >= 90 && x < 100);
  if (pct == null) return null;
  return { threshold_pct: pct, threshold_quote: best, period: /quarter/i.test(best) ? 'quarter' : 'month' };
}

function readTiers(text, threshold) {
  const rows = [];
  const take = (re, f) => { for (const m of text.matchAll(re)) { const r = f(m); if (r && r.credit_pct > 0 && r.credit_pct <= 100 && r.below_pct <= 100) rows.push({ ...r, at: m.index, end: m.index + m[0].length }); } };
  // "less than 99.9% but greater than or equal to 99.0% ... 10%"
  take(new RegExp(`(?:less than|below|under|<)\\s*${NUM}\\s*%\\s*(?:but|and)?\\s*(?:greater than or equal to|equal to or greater than|at least|not less than|>=|≥)\\s*${NUM}\\s*%[^%\\n]{0,60}?${NUM}\\s*%`, 'gi'),
    (m) => ({ below_pct: n(m[1]), from_pct: n(m[2]), credit_pct: n(m[3]) }));
  // "99.0% - 99.9%: 10%" / "99.0% to 99.9% 10%"
  take(new RegExp(`${NUM}\\s*%\\s*(?:-|–|—|to)\\s*(?:<\\s*)?${NUM}\\s*%\\s*[:\\-–—|]?\\s*${NUM}\\s*%`, 'gi'),
    (m) => ({ from_pct: Math.min(n(m[1]), n(m[2])), below_pct: Math.max(n(m[1]), n(m[2])), credit_pct: n(m[3]) }));
  // "less than 95%: 50%" (the bottom tier)
  take(new RegExp(`(?:less than|below|under|<)\\s*${NUM}\\s*%\\s*[:\\-–—|,]?\\s*(?:a\\s+)?(?:service\\s+)?(?:credit\\s+of\\s+)?${NUM}\\s*%`, 'gi'),
    (m) => ({ below_pct: n(m[1]), from_pct: 0, credit_pct: n(m[2]) }));
  // drop a row that sits inside a longer one (the bottom-tier pattern also matches the start of a two-sided row)
  const kept = rows.filter((r) => !rows.some((o) => o !== r && o.at <= r.at && o.end >= r.end && (o.end - o.at) > (r.end - r.at)));
  const seen = new Set();
  const tiers = kept.filter((r) => { const k = `${r.from_pct}|${r.below_pct}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.below_pct - a.below_pct);
  if (!tiers.length) return { tiers: [], problem: 'no credit table found (rows like "less than 99.9% but at least 99.0%: 10%")' };
  const problems = [];
  if (threshold && tiers[0].below_pct !== threshold) problems.push(`the top credit row ends at ${tiers[0].below_pct}%, the promise is ${threshold}%`);
  for (let i = 1; i < tiers.length; i++) if (tiers[i].below_pct !== tiers[i - 1].from_pct) problems.push(`the rows leave a gap between ${tiers[i].below_pct}% and ${tiers[i - 1].from_pct}%`);
  if (tiers[tiers.length - 1].from_pct !== 0) problems.push(`no row covers uptime below ${tiers[tiers.length - 1].from_pct}%`);
  const at = Math.min(...tiers.map((t) => t.at)), end = Math.max(...tiers.map((t) => t.end));
  return { tiers: tiers.map(({ from_pct, below_pct, credit_pct }) => ({ from_pct, below_pct, credit_pct })), tiers_quote: text.slice(at, end), problem: problems[0] || null };
}

function readClaim(text) {
  const s = pieces(text).find((x) => /credit/i.test(x) && /claim|request|submit|notif|notice|apply|ticket|email/i.test(x) && deadlineIn(x));
  if (!s) return { deadline_unstated: true, channel: 'As your order form says', quote: null };
  const d = deadlineIn(s);
  if (!d.amount || !/day/.test(d.unit)) return { deadline_unstated: true, channel: 'As your order form says', quote: s };
  const ch = (/(?:by|via|through)\s+((?:an?\s+)?(?:e-?mail|ticket|support|the customer portal|your account)[^.;,]{0,60})/i.exec(s) || [])[1];
  const channel = ch ? ch.replace(/\s+(?:within|no later|not later|before|after|by)\b.*$/i, '').trim() : 'As your order form says';
  if (/end of (?:the |each |that )?(?:calendar |billing |measurement )?(?:month|period|cycle|quarter)|month in which/i.test(s)) return { days_after_period_end: d.amount, channel, quote: s };
  if (/(?:incident|outage|event|unavailab|downtime|failure)/i.test(s)) return { days_after_incident: d.amount, channel, quote: s };
  return { deadline_unstated: true, channel, quote: s, note: `The order form gives ${d.amount} days but not from when; ask ${'the provider'} before relying on a date.` };
}

function readCap(text) {
  const s = pieces(text).find((x) => /credit/i.test(x) && /exceed|maximum|in no event|not more than|capped|up to|aggregate/i.test(x) && new RegExp(`${NUM}\\s*%`).test(x));
  if (!s) return null;
  const pct = n(new RegExp(`${NUM}\\s*%`).exec(s)[1]);
  return pct > 0 && pct <= 100 ? { pct_of_fee: pct, quote: s } : null;
}

// text -> { terms } or throws SlaReadError with what was read
export function readSla(raw) {
  const text = normalizeSla(raw);
  if (text.length < 40) throw new SlaReadError('Paste the service-level section of your order form: the uptime promise and the credit table.');
  const th = readThreshold(text);
  const tr = readTiers(text, th?.threshold_pct);
  const read = { threshold: th, tiers: tr.tiers, claim: readClaim(text), cap: readCap(text) };
  if (!th) throw new SlaReadError('No uptime promise found (a sentence like "Monthly Uptime of at least 99.9%"). Nothing was guessed.', read);
  if (tr.problem) throw new SlaReadError(`The credit table could not be read for certain: ${tr.problem}. Nothing was guessed.`, read);
  return { text, terms: { ...th, tiers: tr.tiers, tiers_quote: tr.tiers_quote, claim: read.claim, cap: read.cap } };
}

// pasted text + provider + chains -> a rule card, its SLA text saved under data/sla/byo-<hash>.txt, checked like any card
export function byoCard({ provider, chains, text: raw, dataDir, today = new Date().toISOString().slice(0, 10) }) {
  const p = RPC_PROVIDERS.find((x) => x.vendor === provider);
  if (!p) throw new SlaReadError(`Choose a provider: ${RPC_PROVIDERS.map((x) => x.name).join(', ')}.`);
  const list = [...new Set([].concat(chains || []).flatMap((c) => String(c).split(',')).map((c) => c.trim().toLowerCase()).filter(Boolean))];
  if (!list.length) throw new SlaReadError('Choose at least one chain.');
  const bad = list.filter((c) => !p.chains[c]);
  if (bad.length) throw new SlaReadError(`${p.name} chains we can match: ${Object.keys(p.chains).join(', ')} (not ${bad.join(', ')}).`);
  const { text, terms } = readSla(raw);
  const sha = crypto.createHash('sha256').update(text).digest('hex');
  const file = `byo-${sha.slice(0, 16)}.txt`;
  fs.mkdirSync(path.join(dataDir, 'sla'), { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'sla', file), text);
  const { claim, cap } = terms;
  const card = {
    vendor: p.vendor, name: p.name, byo: true, sla_url: null, sla_texts: [{ file, sha256: sha }], checked_at: today, status: 'checked',
    notes: [`Terms read from the order form you pasted (sha256 ${sha.slice(0, 16)}…); downtime counted from ${p.name}'s public status page for each chain's mainnet RPC. Your contract's own definition of downtime decides the claim.`],
    plans: [{
      plan: 'order-form', label: `${p.name} order form`, period: terms.period, customer_must_request: true,
      claim: { ...claim, channel: claim.channel },
      ...(cap && { cap }),
      services: list.map((c) => ({
        service: `${p.name} ${CHAIN_NAMES[c]}`, threshold_pct: terms.threshold_pct, threshold_quote: terms.threshold_quote,
        tiers: terms.tiers, tiers_quote: terms.tiers_quote, match: { components: p.chains[c] },
        measure_note: `Counted from ${p.name}'s status page: ${p.chains[c].join(', ')}, partial and major outages.`,
      })),
    }],
  };
  const problems = checkCard(card, path.join(dataDir, 'sla'));
  if (problems.length) throw new SlaReadError(`The terms read did not pass the card check (${problems[0]}). Nothing was guessed.`, terms);
  return card;
}
