// Web app + JSON API. Node's own http server; no framework.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCredit, CheckError, METHOD_VERSION, asOf } from './engine.js';
import { listCards } from './cards.js';
import { VENDORS, NOT_COVERED } from './vendors.js';
import { draftClaim } from './claim.js';
import { answerObligations, obligationsView } from './obligations.js';
import { openDb } from './db.js';
import { Telegraph } from './telegraph.js';
import { buySecondOpinions, buyContractTerms, learnAnswersAs } from './evidence.js';
import { page, esc, money, pct, dt, dayOnly, badge } from './views.js';
import { landingData, renderLanding } from './landing.js';
import { makePages } from './pages.js';
import { claimLink } from './claimlinks.js';
import { readCoin, priceFromArgus, applyCoin } from './argus.js';
import { readUsdcPayment, usdcQuote } from './usdcbill.js';
import { LinkChecks, linkLabel } from './asklens.js';
import { answerSla, abstainSla, shortView, againstAsked, ERROR_STATUS } from './miner.js';
import { answerUpptime } from './upptime.js';
import { answerTerms, termsView } from './slaterms.js';
import { register as linksRegister, answerLinks, linksView } from './links.js';
import { recordAt, recordView, outageHistory, historyView, wantsProbe, pastNote, unknownPast } from './provider.js';
import { answerFiling } from './filings.js';
import { answerVendor, warmLists } from './vendor.js';
import { answerScreen, load as loadScreen } from './sanctions.js';
import { answerTriage, warmTriage } from './triage.js';
import { answerCve } from './cve.js';
import { answerMail } from './mailsec.js';
import { answerRegistry } from './registry.js';
import { answerDns, answerCert } from './dnscert.js';
import { answerReview } from './secreview.js';
import { answerIp } from './ipcheck.js';
import { answerLink } from './linkcheck.js';
import { answerInvoice } from './invoicematch.js';
import { answerPayment } from './paycheck.js';

// miners that take a question and return one answer: route, short name for the log, function, and the fields that may stand for a question
import { answerFx, keepFxWarm } from './fx.js';
import { answerTx, answerTransfer, answerBalance } from './chain.js';
import { answerDelivery } from './delivery.js';
import { answerFinancials, coinList } from './financials.js';
import { answerRisk } from './payrisk.js';
import { answerFee } from './netfee.js';
import { answerSupply } from './supply.js';
import { answerRates } from './rates.js';
import { answerEconomy } from './economy.js';
import { answerProduct } from './product.js';
import { answerCredit } from './credit.js';
import { answerCardRisk } from './cardrisk.js';
import { answerDisruption } from './disruption.js';
import { answerReturn } from './returns.js';
import { answerFare } from './fare.js';
const SIMPLE = { '/miner/cve': ['CVE lookup', answerCve, ['cve_id', 'cve']], '/miner/email-security': ['email security', answerMail, ['domain']], '/miner/registry': ['company registry', answerRegistry, ['company', 'company_name']], '/miner/dns': ['DNS lookup', answerDns, ['name', 'domain']], '/miner/certificate': ['certificate check', answerCert, ['host', 'domain', 'url']], '/miner/security-review': ['security review', answerReview, ['target']], '/miner/ip-reputation': ['IP reputation', answerIp, ['ip']], '/miner/link-check': ['link check', answerLink, ['url']], '/miner/invoice-match': ['invoice match', answerInvoice, ['invoice']], '/miner/payment-number': ['payment number check', answerPayment, ['bin']],
  '/miner/currency': ['currency conversion', answerFx, ['from_currency', 'amount']], '/miner/transaction': ['transaction lookup', answerTx, ['tx_hash', 'hash']], '/miner/transfer-check': ['transfer check', answerTransfer, ['tx_hash', 'hash']], '/miner/wallet-balance': ['wallet balance', answerBalance, ['address', 'wallet']], '/miner/delivery': ['delivery window', answerDelivery, ['carrier', 'route']], '/miner/financials': ['company financials', answerFinancials, ['asset', 'company']], '/miner/payment-risk': ['payment fraud risk', answerRisk, ['subject', 'details']],
  '/miner/network-fee': ['network fee', answerFee, ['chain']], '/miner/token-supply': ['token supply', answerSupply, ['token']], '/miner/lending-rate': ['lending rate', answerRates, ['rate']], '/miner/economy': ['economic figures', answerEconomy, ['indicator', 'country']],
  '/miner/product-code': ['product code', answerProduct, ['product']], '/miner/credit-figures': ['credit figures', answerCredit, ['score']], '/miner/card-risk': ['card payment risk', answerCardRisk, ['transaction']],
  '/miner/travel-claim': ['travel disruption', answerDisruption, ['route_or_flight']], '/miner/return-window': ['return window', answerReturn, ['retailer']], '/miner/ticket-refund': ['ticket refund', answerFare, ['fare']] };
const YAMLS = { '/miner-cve.yaml': 'moneyowed-cve-record.yaml', '/miner-email.yaml': 'moneyowed-email-spoof-check.yaml', '/miner-registry.yaml': 'moneyowed-company-register.yaml', '/miner-dns.yaml': 'moneyowed-dns-record.yaml', '/miner-certificate.yaml': 'moneyowed-certificate-check.yaml', '/miner-security.yaml': 'moneyowed-security-review.yaml', '/miner-ip.yaml': 'moneyowed-ip-reputation.yaml', '/miner-link.yaml': 'moneyowed-link-check.yaml', '/miner-invoice.yaml': 'moneyowed-invoice-match.yaml', '/miner-payment.yaml': 'moneyowed-payment-number.yaml',
  '/miner-currency.yaml': 'moneyowed-currency-conversion.yaml', '/miner-transaction.yaml': 'moneyowed-transaction-lookup.yaml', '/miner-transfer.yaml': 'moneyowed-transfer-check.yaml', '/miner-balance.yaml': 'moneyowed-wallet-balance.yaml', '/miner-delivery.yaml': 'moneyowed-delivery-window.yaml', '/miner-financials.yaml': 'moneyowed-company-financials.yaml', '/miner-risk.yaml': 'moneyowed-payment-risk.yaml',
  '/miner-fee.yaml': 'moneyowed-network-fee.yaml', '/miner-supply.yaml': 'moneyowed-token-supply.yaml', '/miner-rates.yaml': 'moneyowed-lending-rate.yaml', '/miner-economy.yaml': 'moneyowed-economic-figures.yaml', '/miner-product.yaml': 'moneyowed-product-code.yaml', '/miner-credit.yaml': 'moneyowed-credit-figures.yaml', '/miner-card.yaml': 'moneyowed-card-risk.yaml', '/miner-travel.yaml': 'moneyowed-travel-claim.yaml', '/miner-returns.yaml': 'moneyowed-return-window.yaml', '/miner-fare.yaml': 'moneyowed-ticket-refund.yaml' };
import { answerStated } from './statedcheck.js';
import { withGeneral, withPast } from './general.js';
import { worked } from './worked.js';
import { judged } from './judged.js';
import { casual, withPercent } from './casual.js';
import { everyday } from './everyday.js';
import { lastWord } from './figures.js';
import { withSecondTry } from './told.js';
import { ONE_DAY, dayLengths } from './told2.js';
import { orderAgainst, supplierOf } from './orderagainst.js';
import { readRuns, summary as unitSummary } from './unitchecks.js';
const UNIT = Object.fromEntries([['sla-terms'], ['links', 'supplier-links'], ['provider', 'provider-record'], ['outages', 'outage-history'], ['filings'], ['vendor', 'vendor-check'], ['sanctions', 'sanctions-check'], ['triage', 'fix-first'], ['cve'], ['email-security'], ['registry'], ['dns'], ['certificate'], ['security-review'], ['ip-reputation'], ['link-check'], ['invoice-match'], ['payment-number'], ['currency'], ['transaction'], ['transfer-check'], ['wallet-balance'], ['delivery'], ['financials'], ['payment-risk'], ['network-fee'], ['token-supply'], ['lending-rate'], ['economy'], ['product-code'], ['credit-figures'], ['card-risk'], ['travel-claim'], ['return-window'], ['ticket-refund']].flatMap(([u, alias]) => [[`/miner/${u}`, u], ...(alias ? [[`/${alias}`, u]] : u === 'sla-terms' || u === 'filings' ? [[`/${u}`, u]] : [])]));
import { VENUES, readProbes, startVenueProbes } from './venues.js';
import { buildProof } from './proof.js';
import { stamp, stampSettings } from './stamp.js';
import { sellSettings, createSeller, txUrl } from './sell.js';
import { byoCard, SlaReadError } from './byosla.js';
import { renewalPack } from './renewal.js';
import { PARTNER_PAGES } from './partners.js';
import { answerUptime, answerApiHealth, uptimeView, apiHealthView, uptimeAnswer, askedLimits, apiHealthAnswer, targetFrom, asksSiteNow, siteReading } from './probe.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.MONEYOWED_DATA || path.join(ROOT, 'data'));
const db = openDb(path.join(DATA, 'moneyowed.sqlite'));
// the public check log, read again at most once a minute
let checkCache = { at: 0, v: null };
const checkSummary = () => { if (Date.now() - checkCache.at > 60000) checkCache = { at: Date.now(), v: unitSummary(readRuns(path.join(DATA, 'checks', 'log.jsonl'))) }; return checkCache.v; };
learnAnswersAs(db.allPurchases(500));
const DEFAULT_REGIONS = { aws: ['us-east-1', 'eu-west-1'], gcp: ['us-central1', 'europe-west1'], azure: ['East US', 'West Europe'] };
const REGION_CHOICES = {
  aws: ['us-east-1', 'us-east-2', 'us-west-1', 'us-west-2', 'eu-west-1', 'eu-west-2', 'eu-central-1', 'ap-south-1', 'ap-southeast-1', 'ap-northeast-1', 'sa-east-1', 'af-south-1', 'me-central-1'],
  gcp: ['us-central1', 'us-east1', 'us-east4', 'us-west1', 'europe-west1', 'europe-west2', 'europe-west3', 'europe-west4', 'asia-south1', 'asia-southeast1', 'asia-northeast1', 'southamerica-east1', 'africa-south1'],
  azure: ['East US', 'East US 2', 'West US', 'West US 2', 'Central US', 'North Europe', 'West Europe', 'UK South', 'Germany West Central', 'Central India', 'Southeast Asia', 'Japan East', 'Brazil South', 'South Africa North'],
};

let tg = null;
try {
  if (process.env.TELEGRAPH_PRIVATE_KEY) tg = new Telegraph({ privateKey: process.env.TELEGRAPH_PRIVATE_KEY, ledger: db, limits: { perBucketUsd: Number(process.env.LIMIT_PER_USER_USD || 0.2), globalUsd: Number(process.env.LIMIT_DAILY_USD || 3) } });
} catch (e) { console.error('Telegraph disabled:', e.message); }
const jobs = new Map(); // check id -> 'buying' | 'done' | error text

function json(res, code, body) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body, null, 1)); }
function html(res, code, body) { res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" }); res.end(body); }
async function readRaw(req) {
  let b = '';
  for await (const c of req) { b += c; if (b.length > 100000) throw new Error('request too large'); }
  return b;
}

async function readBody(req) {
  const b = await readRaw(req);
  return req.headers['content-type']?.includes('application/json') ? JSON.parse(b || '{}') : Object.fromEntries(new URLSearchParams(b));
}

// Miner routes take a JSON object, a form, or (contract route) the plain text itself.
async function minerBody(req, textKey) {
  const b = await readRaw(req);
  const type = req.headers['content-type'] || '';
  if (!b.trim()) return {};
  const out = (() => { try { const j = JSON.parse(b); if (j && typeof j === 'object' && !Array.isArray(j)) return j; } catch {}
    if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(b));
    return textKey ? { [textKey]: b } : {}; })();
  req.asked = out; return out;
}

function parseInput(src) {
  const vendor = String(src.vendor || '').trim();
  const regions = [].concat(src.regions || []).flatMap((r) => String(r).split(',')).map((r) => r.trim()).filter(Boolean);
  let spend = src.spend;
  if (typeof spend === 'string') spend = spend.trim() === '' ? undefined : Number(spend.replace(/[$,\s]/g, ''));
  if (typeof spend === 'number' && !(spend >= 0)) throw new CheckError('BAD_INPUT', 'spend must be a positive number (your bill for this period)');
  const usdc = /^usdc$/i.test(String(src.paid_in || '').trim());
  const paid_in = usdc ? 'USDC' : readCoin(src.paid_in);
  if (paid_in === undefined) throw new CheckError('BAD_INPUT', 'paid_in must be USD, USDC, BTC, ETH, SOL, XRP or BNB');
  const paid_tx = usdc && String(src.paid_tx || '').trim() ? String(src.paid_tx).trim() : undefined;
  const paid_chain = paid_tx ? String(src.paid_chain || '').trim().toLowerCase() : undefined;
  return { vendor, plan: src.plan || undefined, period: String(src.period || '').trim(), spend, regions: regions.length ? regions : undefined, mode: src.mode === 'lower' ? 'lower' : 'upper', ...(paid_in && { paid_in }), ...(paid_tx && { paid_tx, paid_chain }) };
}

// A bill paid in crypto: the credit stays in that coin; its dollar value at check time is bought from Argus's miner.
async function runCoinCheck(input, { bucket }) {
  const { paid_in: symbol, paid_tx, paid_chain, ...rest } = input;
  if (symbol === 'USDC') {
    // the bill read from the chain when the payment is given; USDC counts at $1, so no price is bought
    const payment = paid_tx ? await readUsdcPayment({ chain: paid_chain, tx: paid_tx }) : null;
    const amount = payment ? payment.amount : rest.spend;
    if (typeof amount !== 'number') return runCheck(rest);
    const r = runCheck({ ...rest, spend: amount });
    if (payment && typeof rest.spend === 'number' && Math.abs(rest.spend - payment.amount) > 0.005) r.spend_note = `${r.spend_note ? `${r.spend_note} ` : ''}The amount typed (${rest.spend} USDC) differs from the payment on chain; the chain's ${payment.amount} USDC was used.`;
    return applyCoin(r, { symbol, amount, quote: usdcQuote(payment) });
  }
  if (typeof rest.spend !== 'number') return runCheck(rest);
  const quote = await priceFromArgus(tg, symbol, { bucket });
  const r = runCheck({ ...rest, spend: quote.price_usd ? rest.spend * quote.price_usd : undefined });
  return applyCoin(r, { symbol, amount: rest.spend, quote });
}

// For a single typed spend on a multi-service card, apply it to the first service with a credit, and say so.
function runCheck(input) {
  const card = listCards().find((c) => c.vendor === input.vendor);
  if (!card) throw new CheckError('VENDOR_NOT_COVERED', `${input.vendor || 'that vendor'} is not covered yet`);
  if (card.plans[0].per_region && !input.regions) input.regions = DEFAULT_REGIONS[input.vendor];
  let r = checkCredit(input);
  if (typeof input.spend === 'number' && r.services.length > 1) {
    const target = r.services.find((s) => s.credit_pct > 0) || r.services[0];
    r = checkCredit({ ...input, spend: { [target.service]: input.spend } });
    r.spend_note = `The amount you typed was used as the bill for ${target.service}. Give one amount per service for the others.`;
  }
  return r;
}

// Bring your own SLA: the customer's pasted order-form terms become a card for this one check (src/byosla.js).
function runByo(src) {
  const card = byoCard({ provider: String(src.provider || ''), chains: src.chains, text: src.sla, dataDir: DATA });
  let spend = src.spend;
  if (typeof spend === 'string') spend = spend.trim() === '' ? undefined : Number(spend.replace(/[$,\s]/g, ''));
  if (typeof spend === 'number' && !(spend >= 0)) throw new CheckError('BAD_INPUT', 'spend must be a positive number (your bill for this period)');
  const input = { vendor: card.vendor, plan: 'order-form', period: String(src.period || '').trim(), spend, mode: 'upper' };
  let r = checkCredit(input, { card });
  if (typeof spend === 'number' && r.services.length > 1) {
    const target = r.services.find((s) => s.credit_pct > 0) || r.services[0];
    r = checkCredit({ ...input, spend: { [target.service]: spend } }, { card });
    r.spend_note = `The amount you typed was used as the bill for ${target.service}. Give one amount per chain for the others.`;
  }
  r.byo_card = card;
  return { input, result: r };
}

// The proof file is made once, when the check is made, and kept: its fingerprint is what gets stamped on Solana, so the
// file a visitor downloads later is byte for byte the one that was stamped. Stamping stops at MONEYOWED_STAMP_DAY a day.
const STAMP = stampSettings();
const STAMP_DAY = Number(process.env.MONEYOWED_STAMP_DAY || 500);
const proofFile = (id) => path.join(DATA, 'proofs', `${id}.json`);
const feesOf = (result) => { const f = Object.fromEntries((result.services || []).filter((x) => x.fee != null).map((x) => [x.service, x.fee])); return Object.keys(f).length ? f : null; };
function keepProof(id, result) {
  const proof = buildProof({ spend: feesOf(result) }, result);
  fs.mkdirSync(path.dirname(proofFile(id)), { recursive: true });
  fs.writeFileSync(proofFile(id), JSON.stringify(proof));
  return proof;
}
async function startStamp(id, result) {
  if (!result.services?.length) return;
  let proof;
  try { proof = keepProof(id, result); } catch (e) { return; }
  if (!STAMP.on || db.stampsToday() >= STAMP_DAY) return;
  try { db.saveStamp({ check_id: id, proof_sha256: proof.proof_sha256, ...(await stamp({ checkId: id, sha256: proof.proof_sha256, settings: STAMP })) }); }
  catch (e) { db.saveStamp({ check_id: id, proof_sha256: proof.proof_sha256, error: String(e.message).slice(0, 300), steady: e.steady || null }); }
}

// Agents buy a check over x402 (USDC on Base or Solana). The seller is made on the first request, since it asks the
// facilitator what it supports. Tests pass their own seller in through globalThis.__moneyowedSeller.
let sellerP = null;
const getSeller = () => (sellerP ??= globalThis.__moneyowedSeller ? Promise.resolve(globalThis.__moneyowedSeller)
  : sellSettings().then((cfg) => (cfg.on ? createSeller(cfg) : null)).catch((e) => { sellerP = null; throw e; }));

// A renewal pack for an agent: twelve months (or four quarters) of checks, each saved with its proof file and stamp,
// for one x402 price. Same order as a single check: bad input refused free, the work done and saved, then settled.
let renewalSellerP = null;
const getRenewalSeller = () => (renewalSellerP ??= globalThis.__moneyowedRenewalSeller ? Promise.resolve(globalThis.__moneyowedRenewalSeller)
  : sellSettings().then((cfg) => (cfg.on ? createSeller({ ...cfg, price: cfg.renewal_price }) : null)).catch((e) => { renewalSellerP = null; throw e; }));

function renewalInput(vendor, q) {
  const card = listCards().find((c) => c.vendor === vendor);
  if (!card) throw new CheckError('VENDOR_NOT_COVERED', `${vendor || 'that vendor'} is not covered yet`);
  const spend = q.spend && String(q.spend).trim() !== '' ? Number(String(q.spend).replace(/[$,\s]/g, '')) : undefined;
  if (spend !== undefined && !(spend >= 0)) throw new CheckError('BAD_INPUT', 'spend must be a positive number (your bill per period)');
  return { vendor, plan: q.plan, spend, card };
}

async function sellRenewal(req, res, url, vendor) {
  const seller = await getRenewalSeller().catch(() => null);
  if (!seller) return json(res, 503, { error: 'renewal packs are not on sale on this server' });
  const input = renewalInput(vendor, Object.fromEntries(url.searchParams));
  const dry = renewalPack({ ...input, run: (i) => runCheck(i) });
  if (!dry.rows.some((r) => !r.note)) throw new CheckError('NO_HISTORY', `no period of the last year can be checked for ${dry.vendor_name}`);
  const resource = `${process.env.PUBLIC_URL || 'https://' + (req.headers.host || 'localhost')}${url.pathname}${url.search}`;
  const header = req.headers['payment-signature'] || req.headers['x-payment'];
  const ask = async (error) => { const r = await seller.paymentRequired(resource, `Renewal pack: ${dry.vendor_name}, ${dry.from} to ${dry.to}`, error); res.writeHead(402, { ...r.headers, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-REQUIRED' }); return res.end(JSON.stringify(r.body)); };
  if (!header) return ask();
  const v = await seller.verify(header);
  if (v.error) return ask(v.error);
  const results = [];
  const pack = renewalPack({ ...input, run: (i) => { const r = runCheck(i); results.push(r); return r; } });
  const saved = results.map((r) => { const id = db.newId(); db.saveCheck(id, { vendor: r.vendor, plan: r.plan, period: r.period, spend: input.spend }, r, 'x402'); return { id, r }; });
  await Promise.all(saved.map(({ id, r }) => startStamp(id, r)));
  const paid = await seller.settle(v);
  if (paid.error) return ask(paid.error);
  const byPeriod = Object.fromEntries(saved.map(({ id, r }) => [r.period, id]));
  const rows = pack.rows.map((r) => (byPeriod[r.period] ? { ...r, check_id: byPeriod[r.period], check: `/check/${byPeriod[r.period]}`, proof: `/check/${byPeriod[r.period]}/proof.json`, stamp: db.getStamp(byPeriod[r.period]) } : r));
  const sale = { product: 'renewal', check_id: saved[saved.length - 1]?.id || null, vendor: pack.vendor, period: `${pack.from} to ${pack.to}`, network: paid.network, payer: paid.payer || v.payer, amount_usd: paid.amount_usd, tx: paid.tx, url: txUrl(paid.tx, paid.network) };
  db.saveSale(sale);
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'PAYMENT-RESPONSE': paid.header, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-RESPONSE' });
  return res.end(JSON.stringify({ ...pack, rows, sale }, null, 1));
}

async function sellCheck(req, res, url) {
  const seller = await getSeller().catch(() => null);
  if (!seller) return json(res, 503, { error: 'checks are not on sale on this server' });
  const q = Object.fromEntries(url.searchParams);
  const input = parseInput(q);
  delete input.paid_in;
  runCheck({ ...input }); // refuses an unknown vendor or bad input before anyone pays
  const resource = `${process.env.PUBLIC_URL || 'https://' + (req.headers.host || 'localhost')}${url.pathname}${url.search}`;
  const header = req.headers['payment-signature'] || req.headers['x-payment'];
  const ask = async (error) => { const r = await seller.paymentRequired(resource, `Credit check: ${input.vendor} ${input.period}`, error); res.writeHead(402, { ...r.headers, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-REQUIRED' }); return res.end(JSON.stringify(r.body)); };
  if (!header) return ask();
  const v = await seller.verify(header);
  if (v.error) return ask(v.error);
  const result = runCheck({ ...input });
  const id = db.newId();
  db.saveCheck(id, input, result, 'x402');
  await startStamp(id, result);
  const paid = await seller.settle(v);
  if (paid.error) return ask(paid.error);
  const sale = { check_id: id, vendor: input.vendor, period: input.period, network: paid.network, payer: paid.payer || v.payer, amount_usd: paid.amount_usd, tx: paid.tx, url: txUrl(paid.tx, paid.network) };
  db.saveSale(sale);
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'PAYMENT-RESPONSE': paid.header, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-RESPONSE' });
  return res.end(JSON.stringify({ id, ...result, proof: `/check/${id}/proof.json`, stamp: db.getStamp(id), sale }, null, 1));
}

async function startEvidence(id, result, bucket) {
  if (!tg) { jobs.set(id, 'Telegraph buying is switched off on this server (no wallet key set).'); return; }
  jobs.set(id, 'buying');
  try {
    const ev = await buySecondOpinions(tg, result, { bucket, checkId: id, reuse: (q, m) => db.recentAnswer(q, m) });
    db.db.prepare("UPDATE checks SET result = json_set(result, '$.evidence', json(?)) WHERE id = ?").run(JSON.stringify(ev), id);
    if (result.claim?.quote) {
      const terms = await buyContractTerms(tg, result, { bucket, checkId: id, reuse: (q, m) => db.recentAnswer(q, m) });
      db.db.prepare("UPDATE checks SET result = json_set(result, '$.contract_terms', json(?)) WHERE id = ?").run(JSON.stringify(terms), id);
    }
    jobs.set(id, 'done');
  } catch (e) { jobs.set(id, `Telegraph purchase failed: ${e.message}`); }
}

// ---------- pages (src/pages.js)
function loadRecord() {
  const f = path.join(DATA, 'record.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}
// the daily run of our miner against the hand counts, newest first
function loadAccuracy() {
  try { const a = JSON.parse(fs.readFileSync(path.join(DATA, 'miner-accuracy.json'), 'utf8')); return a.runs?.length ? a : null; } catch { return null; }
}
// where each claim goes, with AskLens's check of that link (kept a day; asked again in the background when older)
const linkChecks = new LinkChecks({ file: path.join(DATA, 'linkchecks.json') });
// AskLens is asked only for people: crawlers, link previews and scripts see the saved answer and never trigger a call
const BOT = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|go-http|node|axios|headless|monitor|uptime|scan/i;
export const isHuman = (req) => { const ua = req.headers['user-agent'] || ''; return /mozilla/i.test(ua) && !BOT.test(ua); };
function claimLinkView(vendor, { refresh = false } = {}) {
  const l = claimLink(vendor);
  if (!l) return null;
  if (refresh && linkChecks.stale(l.check)) linkChecks.refresh(l.check).catch(() => {});
  const c = linkChecks.get(l.check);
  return { vendor, ...l, asklens: c, label: linkLabel(c) };
}
const pages = makePages({ db, jobs, loadRecord, loadAccuracy, ROOT, DEFAULT_REGIONS, REGION_CHOICES, claimLinkView });

// ---------- router
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  // A general question in a miner's subject ("what is a blanket purchase order?") gets a fixed answer when the miner found nothing to check.
  const unit = UNIT[p];
  if (unit) { const end = res.end.bind(res); res.end = (chunk, ...rest) => { let out = chunk; try { if (res.statusCode === 200 && typeof chunk === 'string' && chunk[0] === '{') { const q = { ...Object.fromEntries(url.searchParams), ...(req.asked || {}) }, text = q.question || q.query || q.prompt || q.q || q.contract || '', body = JSON.parse(chunk), fixed = casual(unit, text, body) || everyday(unit, text, body) || judged(unit, text, body) || worked(unit, text, body) || lastWord(unit, text, withPast(unit, text, withGeneral(unit, text, body))); if (fixed !== body) out = JSON.stringify(fixed, null, 2); } } catch {} return end(out, ...rest); }; }
  let m0 = null;
  try {
    if (req.method === 'GET' && p === '/') {
      try { return html(res, 200, renderLanding(landingData(DATA, db), { vendorsOptions: listCards().map((c) => `<option value="${esc(c.vendor)}">${esc(c.name)}</option>`).join('') })); }
      catch (e) { console.error(e.code === 'ENOENT' ? 'home page: no data/record.json yet; run npm run collect, then npm run record' : e); return html(res, 200, pages.checkForm()); }
    }
    if (req.method === 'GET' && p === '/check') return html(res, 200, pages.checkForm(Object.fromEntries(url.searchParams)));
    if (req.method === 'GET' && p === '/bill') return html(res, 200, pages.billPage());
    if (req.method === 'GET' && p === '/miners') return html(res, 200, pages.minersPage(Object.fromEntries(url.searchParams)));
    if (req.method === 'GET' && (p === '/checks' || p === '/checks.json')) { const s = checkSummary(); return p === '/checks' ? html(res, 200, pages.checksPage(s)) : json(res, 200, s); }
    if (req.method === 'GET' && p === '/static/bill.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=600' }); return fs.createReadStream(path.join(ROOT, 'src', 'bill.js')).pipe(res); }
    if (req.method === 'GET' && p.startsWith('/static/')) {
      const rel = path.normalize(p.slice('/static/'.length)).replace(/^(\.\.[/\\])+/, '');
      const f = path.join(ROOT, 'static', rel);
      if (!f.startsWith(path.join(ROOT, 'static') + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return html(res, 404, pages.notFound());
      const type = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.csv': 'text/csv; charset=utf-8' }[path.extname(f)] || 'application/octet-stream';
      const size = fs.statSync(f).size;
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (range && (range[1] || range[2])) {
        // byte ranges, so browsers (Safari above all) can play and seek a video
        let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
        let end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); }
        res.writeHead(206, { 'content-type': type, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600' });
        return fs.createReadStream(f, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600' });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'GET' && p === '/health') {
      const stat = VENDORS.map((v) => { const f = path.join(DATA, 'incidents', `${v.vendor}.json`); return { vendor: v.vendor, collected_at: fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).collected_at : null }; });
      return json(res, 200, { ok: true, method: METHOD_VERSION, telegraph: Boolean(tg), wallet: tg?.from || null, spent_today_usd: db.spentToday(null), vendors: stat });
    }
    if (req.method === 'GET' && (p === '/renewal' || (m0 = /^\/(api\/)?renewal\/([\w-]+)$/.exec(p)))) {
      const q = Object.fromEntries(url.searchParams);
      if (p === '/renewal' && !q.vendor) return html(res, 200, pages.renewalForm(q));
      if (p === '/renewal') { const rest = new URLSearchParams(Object.entries(q).filter(([k, v]) => k !== 'vendor' && v !== '')); res.writeHead(303, { location: `/renewal/${encodeURIComponent(q.vendor)}${rest.size ? `?${rest}` : ''}` }); return res.end(); }
      const pack = renewalPack({ ...renewalInput(m0 ? m0[2] : q.vendor, q), run: (input) => runCheck(input) });
      if (m0 && m0[1]) return json(res, 200, pack);
      return html(res, 200, pages.renewalPage(pack));
    }
    if (req.method === 'GET' && p === '/pricing') return html(res, 200, pages.pricingPage());
    if (req.method === 'GET' && PARTNER_PAGES[p]) return html(res, 200, PARTNER_PAGES[p]());
    if (req.method === 'GET' && p === '/contract') return html(res, 200, pages.byoForm(Object.fromEntries(url.searchParams)));
    if (req.method === 'POST' && (p === '/contract' || p === '/api/contract-check')) {
      const body = await readBody(req);
      let made;
      try { made = runByo(body); } catch (e) {
        if (!(e instanceof SlaReadError)) throw e;
        if (p === '/api/contract-check') return json(res, 400, { code: e.code, error: e.message, read: e.read });
        return html(res, 400, pages.byoForm(body, e));
      }
      const { input, result } = made;
      const id = db.newId();
      db.saveCheck(id, input, result, p === '/api/contract-check' ? 'api' : 'web');
      const stamped = startStamp(id, result);
      const bucket = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').split(',')[0].trim();
      const pr = body.evidence !== 'none' && body.evidence !== false ? startEvidence(id, result, `ip:${bucket}`) : null;
      if (p === '/api/contract-check') { await pr; await stamped; return json(res, 200, { id, ...db.getCheck(id).result, stamp: db.getStamp(id) }); }
      res.writeHead(303, { location: `/check/${id}` }); return res.end();
    }
    if (req.method === 'POST' && (p === '/check' || p === '/api/check')) {
      const body = await readBody(req);
      const input = parseInput(body);
      const bucket0 = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').split(',')[0].trim();
      const result = input.paid_in ? await runCoinCheck(input, { bucket: `ip:${bucket0}` }) : runCheck(input);
      const id = db.newId();
      db.saveCheck(id, input, result, p === '/api/check' ? 'api' : 'web');
      const stamped = startStamp(id, result);
      const bucket = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').split(',')[0].trim();
      const evidence = body.evidence !== 'none' && body.evidence !== false;
      if (evidence) {
        const pr = startEvidence(id, result, `ip:${bucket}`);
        if (p === '/api/check') { await pr; await stamped; return json(res, 200, { id, ...db.getCheck(id).result, stamp: db.getStamp(id) }); }
      }
      if (p === '/api/check') { await stamped; return json(res, 200, { id, ...result, stamp: db.getStamp(id) }); }
      res.writeHead(303, { location: `/check/${id}` }); return res.end();
    }
    let m;
    if (req.method === 'GET' && (m = /^\/check\/([\w-]+)\/proof\.json$/.exec(p))) {
      const r = db.getCheck(m[1]);
      if (!r) return json(res, 404, { error: 'not found' });
      // the kept file (the one whose fingerprint was stamped); checks made before proofs were kept are built now
      const body = fs.existsSync(proofFile(m[1])) ? fs.readFileSync(proofFile(m[1]), 'utf8') : JSON.stringify(buildProof({ spend: feesOf(r.result) }, r.result));
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="moneyowed-proof-${m[1]}.json"` });
      return res.end(body);
    }
    if (req.method === 'GET' && (m = /^\/check\/([\w-]+)\.json$/.exec(p))) { const r = db.getCheck(m[1]); return r ? json(res, 200, { id: m[1], ...asOf(r.result), purchases: db.purchasesFor(m[1]), stamp: db.getStamp(m[1]) }) : json(res, 404, { error: 'not found' }); }
    if (req.method === 'GET' && (m = /^\/check\/([\w-]+)$/.exec(p))) { const b = pages.checkPage(m[1]); return b ? html(res, 200, b) : html(res, 404, pages.notFound()); }
    if (req.method === 'GET' && (m = /^\/claim\/([\w-]+)$/.exec(p))) { const b = pages.claimPage(m[1], { human: isHuman(req) }); return b ? html(res, 200, b) : html(res, 404, pages.notFound()); }
    if (req.method === 'POST' && (m = /^\/claim\/([\w-]+)\/status$/.exec(p))) {
      const body = await readBody(req);
      if (!['sent', 'credited', 'refused', 'declined'].includes(body.status)) return json(res, 400, { error: 'bad status' });
      db.setClaim(m[1], body.status, { note: body.note });
      res.writeHead(303, { location: `/claim/${m[1]}` }); return res.end();
    }
    if (req.method === 'GET' && p === '/record') return html(res, 200, pages.recordPage());
    if (req.method === 'GET' && p === '/record.json') { const r = loadRecord(); return r ? json(res, 200, r) : json(res, 404, { error: 'not built' }); }
    if (req.method === 'GET' && p === '/miner/accuracy.json') { const a = loadAccuracy(); return a ? json(res, 200, a) : json(res, 404, { error: 'no run yet' }); }
    if (req.method === 'GET' && p === '/record.csv') {
      const r = loadRecord(); if (!r) return json(res, 404, { error: 'not built' });
      const cols = ['period', 'vendor', 'plan', 'service', 'uptime_pct', 'threshold_pct', 'covered_minutes', 'credit_pct', 'deadline', 'owed'];
      res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8' });
      return res.end([cols.join(','), ...r.rows.map((x) => cols.map((c) => JSON.stringify(x[c] ?? '')).join(','))].join('\n'));
    }
    let vm;
    if (req.method === 'GET' && (vm = /^\/miner\/probes\/([a-z]+)$/.exec(p))) {
      // Every probe behind a venue answer, so anyone can recount it. ?hours=N (default 24, at most 720).
      const v = VENUES.find((x) => x.id === vm[1]);
      if (!v) return json(res, 404, { error: { code: 'NOT_FOUND', message: 'unknown venue' } });
      const hours = Math.min(720, Math.max(1, Number(url.searchParams.get('hours')) || 24));
      const end = new Date(), start = new Date(+end - hours * 3600000);
      const rows = readProbes(v.id, start, end);
      return json(res, 200, { venue: v.name, url: v.url, rule: 'up = HTTP 200 with valid JSON within 8 s; one probe a minute', from: start.toISOString(), to: end.toISOString(), probes: rows.length, up: rows.filter((r) => r.up).length, rows });
    }
    if ((p === '/miner/sla' || p === '/sla-compliance') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req)) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const full = String(q.detail || '').toLowerCase() === 'full';
      const send = (body) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(full ? body : shortView(body), null, full ? 1 : 2)); };
      try {
        const a = answerSla(q);
        db.minerCall({ service: q.service || q.question, period: q.period, status: 200, uptime_pct: a.uptime_pct, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return send(a);
      } catch (e) {
        const status = ERROR_STATUS[e.code] || 500;
        db.minerCall({ service: q.service || q.question, period: q.period, status, code: e.code || 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        if (status === 500) { console.error('miner', e); return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } }); }
        // figures stated in the request itself (they can arrive in any of the three fields) still give a verdict
        const t = answerTerms({ question: [q.question || q.query, q.service, q.plan, q.period].filter(Boolean).join('. ') });
        if (t.compliant != null) return full ? send({ ...t, period: q.period || t.period }) : (res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }), res.end(JSON.stringify(termsView(t), null, 2)));
        return send(abstainSla(q, e));
      }
    }
    // SLA compliance from the figures in the question itself; a tracked vendor asked with no figures gets its measured record
    if ((p === '/miner/sla-terms' || p === '/sla-terms') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const full = String(q.detail || '').toLowerCase() === 'full';
      const send = (body) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body, null, 2)); };
      const asked = String(q.question || q.query || q.prompt || q.service || '').slice(0, 80);
      try {
        if (q.question) q.question = withPercent(String(q.question));
        const published = await answerUpptime(q);   // a question about Upptime's own published summary is read from it
        if (published) {
          db.minerCall({ service: `terms: ${asked}`, period: q.period, status: 200, uptime_pct: published.uptime_pct, code: published.compliant == null ? 'NOT_DECIDED' : 'PUBLISHED', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
          return send(published);
        }
        const a = answerTerms(q);
        // incidents quoted from a status page with the minutes each stayed open: open time is not outage time, so a vendor we hold
        // a record for is still measured from that record, under its own SLA terms; the sum of open minutes is used only for others
        const listed = /\bmin(?:ute)?s?\s+open\b/i.test(String(q.question || q.query || q.prompt || '')), openMin = listed ? [...String(q.question || q.query || q.prompt || '').matchAll(/(\d[\d,]*(?:\.\d+)?)\s*min(?:ute)?s?\s+open\b/gi)].map((x) => +x[1].replace(/,/g, '')) : [];
        // a site of the asker's own, asked about "right now", with no figures: one live reading answers it
        if (a.compliant == null && !listed && asksSiteNow(q)) {
          const site = (/https?:\/\/[^\s"'<>]+/i.exec(`${q.url || ''} ${q.service || ''} ${q.question || q.query || q.prompt || ''}`) || [])[0]?.replace(/[.,;)]+$/, ''), u = site ? await answerUptime({ url: site }).catch(() => null) : null, now1 = u ? siteReading(u, uptimeAnswer(u), q) : null;
          if (now1) { db.minerCall({ service: `terms: ${asked}`, period: q.period, status: 200, uptime_pct: null, code: 'LIVE_READING', from_telegraph: fromTelegraph, ms: Date.now() - t0 }); return send(now1); }
        }
        if (a.compliant == null || listed) {
          // the question leaves the measurement out: a vendor we hold an incident record for is measured from it
          for (const service of [q.service, q.question || q.query || q.prompt].filter((x) => x && String(x).trim())) {
            try {
              const sla = answerSla({ service: String(service).slice(0, 300), period: q.period || a.period_ask || undefined, plan: q.plan });
              if (/^(?:AWS|Amazon|Microsoft|Azure)\b/i.test(sla.vendor || '')) break;      // no measured record of these two is kept for the miners
              const m = againstAsked(sla, a.sla_target_pct);
              if (listed && openMin.length && m.answer) m.answer = `${m.answer} The ${openMin.length === 1 ? 'incident' : `${openMin.length} incidents`} quoted in the question stayed open ${openMin.length > 1 ? `${openMin.join(' + ')} = ` : ''}${openMin.reduce((x, y) => x + y, 0)} minutes; open time on a status page is not outage time, and only what the vendor marked as an outage on a covered service is counted here.`;
              db.minerCall({ service: `terms: ${asked}`, period: q.period, status: 200, uptime_pct: m.uptime_pct, code: 'MEASURED', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
              return send(full ? m : shortView(m));
            } catch { /* not a vendor we hold a record for: the answer below names what is missing */ }
          }
        }
        db.minerCall({ service: `terms: ${asked}`, period: q.period, status: 200, uptime_pct: a.uptime_pct, code: a.status === 'not_decided' ? 'NOT_DECIDED' : null, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return send(full ? a : termsView(a));
      } catch (e) {
        console.error('miner terms', e);
        db.minerCall({ service: `terms: ${asked}`, period: q.period, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    if ((p === '/miner/links' || p === '/supplier-links') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const full = String(q.detail || '').toLowerCase() === 'full';
      const asked = String(q.po_number || q.organisation || q.question || q.vendor || '').slice(0, 80);
      try {
        const a = await orderAgainst(q) || supplierOf(q) || await withSecondTry('links', (x) => answerLinks(linksRegister(path.join(DATA, 'links', 'austender'), [path.join(ROOT, 'links'), path.join(DATA, 'links', 'documents')]), x), q);
        db.minerCall({ service: `links: ${asked}`, period: q.since || null, status: 200, code: a.status, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
        return res.end(JSON.stringify(full ? a : linksView(a), null, 2));
      } catch (e) {
        console.error('miner links', e);
        db.minerCall({ service: `links: ${asked}`, period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    // Is this supplier who it says it is: tax number, registration, bank account, sanctions, each against its official source.
    if ((p === '/miner/vendor' || p === '/vendor-check') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      if (!String(q.question || q.query || q.prompt || q.vendor || q.vat_number || '').trim()) return json(res, 400, { error: { code: 'MISSING_QUESTION', message: 'send the question, or vendor and vat_number' } });
      try {
        const supplier = (abn) => { const c = linksRegister(path.join(DATA, 'links', 'austender'), [path.join(ROOT, 'links'), path.join(DATA, 'links', 'documents')]).suppliers.get(`abn:${abn}`); return c ? { name: c.name || [...c.names.keys()][0] } : null; };
        const a = await withSecondTry('vendor', (x) => answerVendor(x, { supplier }), q);
        // the log keeps no vendor name, tax number or account
        db.minerCall({ service: 'vendor check', period: null, status: 200, code: a.status.toUpperCase(), from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(a, null, 2));
      } catch (e) {
        console.error('vendor:', e.message);
        db.minerCall({ service: 'vendor check', period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    // Is this name, wallet or ship on the US, EU, UN or UK sanctions lists, each read from its own publisher once a day.
    if ((p === '/miner/sanctions' || p === '/sanctions-check') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      if (!String(q.question || q.query || q.prompt || q.name || '').trim()) return json(res, 400, { error: { code: 'MISSING_QUESTION', message: 'send the question, or a name' } });
      try {
        const a = await withSecondTry('sanctions', answerScreen, q);
        // the log keeps no name, birth date or wallet
        db.minerCall({ service: 'sanctions screening', period: null, status: 200, code: a.status.toUpperCase(), from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(a, null, 2));
      } catch (e) {
        console.error('sanctions:', e.message);
        db.minerCall({ service: 'sanctions screening', period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    // Which vulnerability to fix first: NVD severity, CISA's exploited list and EPSS, with what the question says of each asset.
    if ((p === '/miner/triage' || p === '/fix-first') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      if (!String(q.question || q.query || q.prompt || q.cve_id || '').trim()) return json(res, 400, { error: { code: 'MISSING_QUESTION', message: 'send the question, or a cve_id' } });
      try {
        const a = await answerTriage(q);
        // the log keeps no finding or asset
        db.minerCall({ service: 'vulnerability triage', period: null, status: 200, code: a.status.toUpperCase(), from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(a, null, 2));
      } catch (e) {
        console.error('triage:', e.message);
        db.minerCall({ service: 'vulnerability triage', period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    // How severe a CVE is, whether a domain's mail can be faked, a company's register record, a domain's DNS and a site's certificate. The log keeps no question.
    if (SIMPLE[p] && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now(), [service, run, stand] = SIMPLE[p]; let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      if (![q.question, q.query, q.prompt, ...stand.map((k) => q[k])].some((x) => String(x || '').trim())) return json(res, 400, { error: { code: 'MISSING_QUESTION', message: `send the question, or ${stand[0]}` } });
      try {
        const a = await withSecondTry(UNIT[p], run, q); db.minerCall({ service, period: null, status: 200, code: String(a.status || a.verdict || 'answered').toUpperCase(), from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(a, null, 2));
      } catch (e) {
        console.error(`${service}:`, e.message); db.minerCall({ service, period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    // Has a company filed it, when was it accepted, and what did it report: read live from the SEC's own open data.
    if ((p === '/miner/filings' || p === '/filings') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const asked = String(q.question || q.query || q.prompt || q.entity || '').slice(0, 80);
      if (!asked.trim()) return json(res, 400, { error: { code: 'MISSING_QUESTION', message: 'send the question, or entity and period' } });
      try {
        const a = await withSecondTry('filings', answerFiling, q);
        db.minerCall({ service: `filings: ${asked}`, period: String(q.period || '').slice(0, 40) || null, status: 200, code: a.status.toUpperCase(), from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(a, null, 2));
      } catch (e) {
        console.error('filings:', e.message);
        db.minerCall({ service: `filings: ${asked}`, period: null, status: 503, code: 'SOURCE_DOWN', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 503, { error: { code: 'SOURCE_DOWN', message: 'SEC EDGAR did not answer, so nothing is said about this filing. Try again shortly.' } });
      }
    }
    // A provider's own published incident record: what it showed at a time, and how long its past incidents lasted.
    // A request that only gives an address to check now gets the live check instead (same answer as the uptime routes).
    if ((p === '/miner/provider' || p === '/provider-record' || p === '/miner/outages' || p === '/outage-history') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'question')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const full = String(q.detail || '').toLowerCase() === 'full';
      const kind = /provider/.test(p) ? 'record' : 'history';
      const asked = String(q.question || q.query || q.prompt || q.provider || q.url || '').slice(0, 80);
      const send = (body) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body, null, 2)); };
      try {
        const given = answerStated(q, kind);   // the question brings its own readings: they are judged, nothing is probed
        if (given) {
          db.minerCall({ service: `${kind}: ${asked}`, period: 'stated readings', status: 200, code: 'STATED', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
          return send(given);
        }
        if (wantsProbe(q, kind)) {
          const a = kind === 'record' ? await answerUptime(q) : await answerApiHealth(q);
          db.minerCall({ service: `${kind}: ${a.url || asked}`, period: 'live check', status: 200, code: a.status === 'not_checked' ? 'NOT_CHECKED' : 'PROBE', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
          // every reply carries the fields the miner file maps, empty when nothing was measured
          const blank = kind === 'record' ? { is_up: null, url: a.url ?? null, status_code: null, latency_ms: null, error: null } : { healthy: null, url: a.url ?? null, status_code: null, latency_ms: null, content_type: null };
          const view = full ? { ...a } : { ...blank, ...(kind === 'record' ? uptimeAnswer(a) : apiHealthAnswer(a)) }, note = pastNote(q);
          const unknown = full ? null : unknownPast(q, view);
          if (unknown) return send(unknown);
          if (!full && view.answer) view.answer += askedLimits(q, a);
          if (note && view.answer) view.answer = note.figure ? `${note.text} ${view.answer}` : `${view.answer} ${note.text}`;
          return send(view);
        }
        // "how long did GitHub's Webhooks incident on 13 December 2026 last": that day's record holds the length
        if (kind === 'history' && !full && /\b(?:how long|duration|length|lasted?)\b/i.test(asked + String(q.question || '')) && ONE_DAY.test(String(q.question || ''))) { const one = await recordAt(q).then(recordView).catch(() => null), say = one && dayLengths(one); if (say) { db.minerCall({ service: `history: ${asked}`, period: one.time || null, status: 200, code: 'ONE_DAY', from_telegraph: fromTelegraph, ms: Date.now() - t0 }); return send({ ...historyView(outageHistory(q)), ...say }); } }
        const a = kind === 'record' ? await recordAt(q) : outageHistory(q);
        db.minerCall({ service: `${kind}: ${asked}`, period: a.as_of || null, status: 200, code: a.status, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return send(full ? a : kind === 'record' ? recordView(a) : historyView(a));
      } catch (e) {
        console.error('miner', kind, e);
        db.minerCall({ service: `${kind}: ${asked}`, period: null, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    if ((p === '/miner/uptime' || p === '/miner/api-health' || p === '/server-uptime' || p === '/api-health') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req)) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      const kind = /uptime/.test(p) ? 'uptime' : 'api-health';
      try {
        // a question put in the address field, with no address in it, is judged on the readings it quotes
        const words = String(q.url || q.question || ''), given = p.startsWith('/miner/') && /\s/.test(words) && !targetFrom(q).url ? answerStated({ question: words }, kind === 'uptime' ? 'record' : 'history') : null;
        if (given) {
          db.minerCall({ service: words.slice(0, 80), period: kind, status: 200, code: 'STATED', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
          return res.end(JSON.stringify(given, null, 2));
        }
        const a = kind === 'uptime' ? await answerUptime(q) : await answerApiHealth(q);
        db.minerCall({ service: a.url || q.url || q.question, period: kind, status: 200, code: a.status === 'not_checked' ? 'NOT_CHECKED' : null, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        const full = String(q.detail || '').toLowerCase() === 'full';
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
        const miner = p.startsWith('/miner/');   // what Telegraph calls: one plain-language answer
        const view = full ? a : miner ? (kind === 'uptime' ? uptimeAnswer(a) : apiHealthAnswer(a)) : kind === 'uptime' ? uptimeView(a) : apiHealthView(a);
        return res.end(JSON.stringify(view, null, 2));
      } catch (e) {
        console.error('miner', kind, e);
        db.minerCall({ service: q.url || q.question, period: kind, status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    if ((p === '/miner/contract' || p === '/contract-obligations') && (req.method === 'GET' || req.method === 'POST')) {
      const t0 = Date.now();
      let q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') q = { ...q, ...(await minerBody(req, 'contract')) };
      const fromTelegraph = /telegraph|anjoman|go-http-client/i.test(req.headers['user-agent'] || '');
      try {
        const a = await answerObligations(q);
        db.minerCall({ service: String(q.contract || q.question || '').slice(0, 80), period: 'contract', status: 200, code: a.status === 'not_audited' ? 'NOT_AUDITED' : null, from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        const short = String(q.view || '').toLowerCase() === 'short';
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
        return res.end(JSON.stringify(short ? obligationsView(a) : a, null, 2));
      } catch (e) {
        console.error('miner contract', e);
        db.minerCall({ service: 'contract', period: 'contract', status: 500, code: 'ERROR', from_telegraph: fromTelegraph, ms: Date.now() - t0 });
        return json(res, 500, { error: { code: 'ERROR', message: 'internal error' } });
      }
    }
    if (req.method === 'GET' && p === '/sample-invoice') return html(res, 200, pages.sampleInvoice());
    if (req.method === 'GET' && p === '/extension.zip') {
      const f = path.join(ROOT, 'static', 'moneyowed-extension.zip');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="moneyowed-extension.zip"' });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'GET' && (p === '/miner-provider.yaml' || p === '/miner-outages.yaml')) {
      const f = path.join(ROOT, 'miner', p === '/miner-provider.yaml' ? 'moneyowed-provider-record.yaml' : 'moneyowed-outage-history.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-vendor.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-vendor-check.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-sanctions.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-sanctions-check.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-triage.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-fix-first.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && YAMLS[p]) {
      const f = path.join(ROOT, 'miner', YAMLS[p]);
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-filings.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-filing-record.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-links.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-supplier-links.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner-terms.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-sla-terms.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/miner.yaml') {
      const f = path.join(ROOT, 'miner', 'moneyowed-sla.yaml');
      if (!fs.existsSync(f)) return html(res, 404, pages.notFound());
      res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'access-control-allow-origin': '*' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && p === '/evidence') return html(res, 200, pages.evidencePage());
    if (req.method === 'GET' && p === '/favicon.ico') { res.writeHead(204, { 'cache-control': 'public, max-age=86400' }); return res.end(); }
    if (req.method === 'GET' && p === '/x402/check') return await sellCheck(req, res, url);
    if (req.method === 'GET' && (m = /^\/x402\/renewal\/([\w-]+)$/.exec(p))) return await sellRenewal(req, res, url, m[1]);
    if (req.method === 'GET' && p === '/sales.json') return json(res, 200, db.allSales(500));
    if (req.method === 'GET' && p === '/purchases.json') return json(res, 200, db.allPurchases(500).map(({ answer, ...x }) => x));
    if (req.method === 'GET' && (m = /^\/api\/cards\/([\w-]+)$/.exec(p))) { const c = listCards().find((x) => x.vendor === m[1]); return c ? json(res, 200, c) : json(res, 404, { code: 'VENDOR_NOT_COVERED', error: `no rule card for ${m[1]}` }); }
    if (req.method === 'GET' && (m = /^\/api\/claim-link\/([\w-]+)$/.exec(p))) { const v = claimLinkView(m[1], { refresh: isHuman(req) }); return v ? json(res, 200, v) : json(res, 404, { error: `no claim address for ${m[1]}` }); }
    if (req.method === 'GET' && p === '/api/vendors') return json(res, 200, listCards().map((c) => ({ vendor: c.vendor, name: c.name, plans: c.plans.map((pl) => ({ plan: pl.plan, label: pl.label, period: pl.period, per_region: Boolean(pl.per_region), services: pl.services.map((s) => s.service) })), regions: REGION_CHOICES[c.vendor] || null })));
    return html(res, 404, pages.notFound());
  } catch (e) {
    if (e instanceof CheckError || e.code) {
      if (p.startsWith('/api/')) return json(res, 400, { code: e.code, error: e.message });
      return html(res, 400, pages.errorPage(e.code, e.message));
    }
    console.error(e);
    return p.startsWith('/api/') ? json(res, 500, { error: 'internal error' }) : html(res, 500, page('Error', '<p>Something went wrong on our side.</p>'));
  }
});

const PORT = Number(process.env.PORT || 8787);
if (process.env.MONEYOWED_VENUE_PROBES !== 'off' && !process.env.NODE_TEST_CONTEXT) startVenueProbes();
// the sanctions lists are read shortly after start and kept fresh, so a question never waits for them
setTimeout(() => { keepFxWarm(); coinList().catch(() => {}); warmTriage(); setInterval(warmTriage, 6 * 36e5).unref(); try { loadScreen(); } catch (e) { console.error('sanctions lists:', e.message); } warmLists(); setInterval(warmLists, 6 * 36e5).unref(); }, 15000).unref();
// Under systemd socket activation the listening socket is handed over as descriptor 3 and stays open across a restart,
// so a request that arrives while the service restarts waits a moment instead of failing.
const handed = process.env.LISTEN_FDS === '1' && (!process.env.LISTEN_PID || Number(process.env.LISTEN_PID) === process.pid);
const up = () => console.log(`MONEY OWED on ${handed ? 'the socket handed over by systemd' : `http://${process.env.HOST || '127.0.0.1'}:${PORT}`} (telegraph ${tg ? 'on' : 'off'})`);
if (handed) server.listen({ fd: 3 }, up); else server.listen(PORT, process.env.HOST || '127.0.0.1', up);
// On a stop signal, answers that are under way are finished before the process leaves (20 seconds at most).
let leaving = false;
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { if (leaving) return; leaving = true; console.log(`${sig}: finishing the answers under way`); server.close(() => process.exit(0)); server.closeIdleConnections?.(); setTimeout(() => process.exit(0), 20000).unref(); });
export default server;
