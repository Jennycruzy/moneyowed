#!/usr/bin/env node
// MONEY OWED as an MCP server (stdio, JSON-RPC 2.0). Tools call the public MONEY OWED API; nothing is sent to a vendor.
// Add to an MCP client:  { "command": "node", "args": ["/path/to/moneyowed/bin/moneyowed-mcp.js"] }
import readline from 'node:readline';
import { draftClaim } from '../src/claim.js';
import { prepayCheck } from '../src/prepay.js';
import fs from 'node:fs';
import path from 'node:path';
import { home, keyFromHome } from '../src/watch.js';

const API = process.env.MONEYOWED_API || 'https://moneyowed.38-49-216-59.sslip.io';
// the public API allows about 10 checks a minute per address: wait and retry instead of failing
const call = async (p, init) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${API}${p}`, init);
    if ((r.status === 429 || r.status === 503) && attempt < 8) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
    const text = await r.text();
    let j; try { j = JSON.parse(text); } catch { throw new Error(`HTTP ${r.status}`); }
    if (!r.ok) throw new Error(`${j.code ? `${j.code}: ` : ''}${j.error?.message || j.error || `HTTP ${r.status}`}`);
    return j;
  }
};
const get = (p) => call(p);
const post = (p, body) => call(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const str = (description) => ({ type: 'string', description });

const TOOLS = [
  { name: 'check_credit', description: 'Is a service credit owed by a vendor for a billing period under its written SLA? Returns verdict (OWED, NOT_OWED, WINDOW_CLOSED, PERIOD_OPEN), uptime on covered services, minutes counted, credit percent and amount, the last day to claim (a date, inclusive), and a check id.',
    inputSchema: { type: 'object', required: ['vendor', 'period'], properties: { vendor: str('Vendor id, e.g. github, jira, vercel, aws (see list_vendors)'), period: str('Billing period: YYYY-MM, or YYYY-Qn for GitHub'), plan: str('Plan id when the vendor has several (optional)'), spend: { type: 'number', description: "The period's bill (optional, gives the amount), in USD unless paid_in says otherwise" }, paid_in: str('Currency the bill was paid in: USD (default), BTC, ETH, SOL, XRP or BNB. A crypto bill keeps the credit in that coin, and its dollar value at check time is bought from Argus on Telegraph'), regions: str('Comma-separated regions, required for aws, gcp, azure') } },
    run: async (a) => { const r = await post('/api/check', { ...a, evidence: 'none' }); return { id: r.id, code: r.code, vendor: r.vendor_name, plan: r.plan_label, period: r.period, credit_usd_total: r.credit_usd_total, ...(r.paid_in && { paid_in: r.paid_in.symbol, credit_coin_total: r.credit_coin_total, price: r.paid_in.price_usd ? { usd: r.paid_in.price_usd, from: `Argus miner ${r.paid_in.miner_id} on Telegraph`, cost_usd: r.paid_in.cost_usd } : { error: r.paid_in.error } }), last_day_to_claim: r.last_day, last_day_to_claim_later_reading: r.last_day_later || undefined, days_left: r.days_left, window_ends_at: r.deadline, deadline_rule: r.deadline_rule, services: r.services.map((s) => ({ service: s.service, uptime_pct: s.uptime_pct, threshold_pct: s.threshold_pct, covered_minutes: s.covered_minutes, credit_pct: s.credit_pct, credit_usd: s.credit_usd, ...(s.credit_coin != null && { credit_coin: s.credit_coin }) })), page: `${API}/check/${r.id}`, proof: `${API}/check/${r.id}/proof.json` }; } },
  { name: 'list_incidents', description: 'Every vendor incident in a checked period, with whether it counted under the SLA and why. Takes the id returned by check_credit.',
    inputSchema: { type: 'object', required: ['check_id'], properties: { check_id: str('Id from check_credit') } },
    run: async ({ check_id }) => { const r = await get(`/check/${encodeURIComponent(check_id)}.json`); return r.services.map((s) => ({ service: s.service, incidents: s.incidents.map((i) => ({ name: i.name, start: i.start, end: i.end, counted: i.in_scope, minutes: i.minutes, reason: i.reason, url: i.url })) })); } },
  { name: 'get_rule_card', description: "A vendor's SLA terms as used for the decision: thresholds, credit tiers, cap and claim deadline, each with the vendor's own words quoted.",
    inputSchema: { type: 'object', required: ['vendor'], properties: { vendor: str('Vendor id') } },
    run: async ({ vendor }) => get(`/api/cards/${encodeURIComponent(vendor)}`) },
  { name: 'draft_claim', description: "Draft the credit claim email for an OWED check. Returns the text for the customer to send, and where to send it: the vendor's claim address with AskLens's check of that link (safe, warning, or not confirmed). Nothing is sent.",
    inputSchema: { type: 'object', required: ['check_id'], properties: { check_id: str('Id from check_credit'), customer: str('Customer company name (optional)'), account: str('Account or org id (optional)') } },
    run: async ({ check_id, customer, account }) => {
      const r = await get(`/check/${encodeURIComponent(check_id)}.json`);
      const d = draftClaim(r, { customer, account });
      const l = await get(`/api/claim-link/${encodeURIComponent(r.vendor)}`).catch(() => null);
      return { ...d, send_at: l ? { address: l.open, source: l.from, link_check: l.label.text, asklens: l.asklens } : undefined };
    } },
  { name: 'sla_compliance', description: 'Uptime of a vendor service over any past window ("last 30 days", "2026-10", "2026-Q3") against its SLA target, counting only vendor-marked outages on covered services.',
    inputSchema: { type: 'object', required: ['service', 'period'], properties: { service: str('Vendor and optional service/region, e.g. "GitHub Actions", "Amazon EC2 us-east-1"'), period: str('Past period') } },
    run: async ({ service, period }) => get(`/miner/sla?service=${encodeURIComponent(service)}&period=${encodeURIComponent(period)}&detail=full`) },
  { name: 'prepay_check', description: 'Before paying a software vendor: does this plan come with an SLA, and has the vendor kept it? Returns ALLOW, BLOCK (plan has no SLA, the promise was missed in 3+ of the last 6 months, or AskLens flags the pay-to wallet) or HOLD (terms or wallet cannot be checked), with the SLA quote and month-by-month record. Nothing is paid.',
    inputSchema: { type: 'object', required: ['vendor'], properties: { vendor: str('Vendor id'), plan: str('Plan id being bought, e.g. standard, premium, starter'), amount: { type: 'number', description: 'Amount about to be paid in USD (optional)' }, regions: str('Comma-separated regions, required for aws, gcp, azure'), pay_to: str('Wallet address the bill asks to be paid to, if any; AskLens checks it before the answer (optional)'), chain: str('Chain of pay_to: eth or base (default eth)') } },
    run: async ({ vendor, plan, amount, regions, pay_to, chain }) => { const { payment, ...r } = await prepayCheck({ vendor, plan, amount, regions: regions ? regions.split(',') : [], pay_to, chain }, { getJson: get, postJson: post }); return { ...r, this_purchase: payment ? (payment.status === 'NOT_PAID' ? 'not paid by MONEY OWED: it only checks; you make the payment yourself' : payment) : undefined }; } },
  { name: 'ask_telegraph', description: "Buy one answer from independent specialist agents on Telegraph, for questions MONEY OWED does not cover itself (a vendor with no rule card, a live uptime or API health check, a contract clause). Paid from the user's own Telegraph testnet key, about $0.01 an answer, within a daily cap; each purchase is logged with the miner, cost and answer hash. Treat the answer as a second source, never as a MONEY OWED verdict.",
    inputSchema: { type: 'object', required: ['intent', 'question'], properties: { intent: str('Telegraph intent: SLA_COMPLIANCE_GENERAL, SERVER_UPTIME_MONITOR_GENERAL, API_HEALTH_CHECK_GENERAL, CONTRACT_OBLIGATION_AUDIT_GENERAL or another listed on the node'), question: str('The question in plain words'), service: str('For SLA questions: the service, e.g. "Netlify"'), period: str('For SLA questions: the period, e.g. "August 2026"'), url: str('For uptime and API health questions: the address to check'), contract: str('For contract questions: the clause text'), miner_id: str('Ask one miner by id instead of letting Telegraph route (optional)') } },
    run: async (a) => askTelegraph(a) },
  { name: 'resolve_complaint', description: "A customer's message about an outage, a refund or a service credit, resolved against the vendor's written SLA: ENTITLED (with the amount and last day to claim), NOT_ENTITLED, WINDOW_CLOSED, PERIOD_OPEN, NO_SLA (the plan has none, with the vendor's sentence), NOT_COVERED or NEED_INFO (what to ask the customer), plus a reply ready to send. A language model (Tencent Hunyuan, tencent/hy4, via OpenRouter; needs OPENROUTER_API_KEY) reads the message and writes the reply; MONEY OWED's check makes the decision, and a reply that uses any number not in the decision is replaced by fixed text.",
    inputSchema: { type: 'object', required: ['message'], properties: { message: str("The customer's message, as written") } },
    run: async ({ message }) => { const { resolveComplaint, makeLlm } = await import('../src/resolve.js'); const llm = makeLlm(); if (!llm) throw new Error('Set OPENROUTER_API_KEY to use resolve_complaint (the model reads the message; the decision is made by MONEY OWED).'); return resolveComplaint(message, { llm, api: API, getJson: get, postJson: post }); } },
  { name: 'list_vendors', description: 'Covered vendors, their plans with an SLA, and the billing period each uses.',
    inputSchema: { type: 'object', properties: {} }, run: async () => get('/api/vendors') },
];

// Telegraph purchases from the MCP server: the user's own key (TELEGRAPH_PRIVATE_KEY or ~/.moneyowed/.env),
// a daily cap (MONEYOWED_TELEGRAPH_DAY_USD, default $0.10) and a local log of every purchase.
async function askTelegraph({ intent, question, service, period, url, contract, miner_id }) {
  const key = process.env.TELEGRAPH_PRIVATE_KEY || keyFromHome();
  if (!key) throw new Error('No Telegraph key: put TELEGRAPH_PRIVATE_KEY=0x... in ~/.moneyowed/.env (a testnet key with test USDC).');
  const { Telegraph } = await import('../src/telegraph.js');
  const log = path.join(home(), 'telegraph-purchases.jsonl');
  const today = new Date().toISOString().slice(0, 10);
  const ledger = {
    spentToday: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []).filter((x) => x.at.startsWith(today)).reduce((t, x) => t + (x.cost_usd || 0), 0),
    record: (x) => { fs.mkdirSync(path.dirname(log), { recursive: true }); fs.appendFileSync(log, JSON.stringify(x) + '\n'); },
  };
  const cap = Number(process.env.MONEYOWED_TELEGRAPH_DAY_USD || 0.1);
  const tg = new Telegraph({ privateKey: key, ledger, limits: { perBucketUsd: cap, globalUsd: cap } });
  const params = Object.fromEntries(Object.entries({ service, period, url, contract }).filter(([, v]) => v));
  const p = await tg.ask({ intent, query: question, params }, { minerId: miner_id || null, bucket: 'mcp' });
  return { intent, miner_id: p.miner_id, miner_name: p.miner_name, route: p.route, status: p.status, paid_usd: p.cost_usd, seconds: +(p.latency_ms / 1000).toFixed(1), answer: p.answer, error: p.error, answer_sha256: p.answer_sha256, receipt: p.receipt, spent_today_usd: +ledger.spentToday().toFixed(2), daily_cap_usd: cap, log };
}

const send = (m) => process.stdout.write(JSON.stringify(m) + '\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  if (id === undefined) return; // notifications
  try {
    if (method === 'initialize') return send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'moneyowed', version: '1.0.0' } } });
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS.map(({ run, ...t }) => t) } });
    if (method === 'tools/call') {
      const t = TOOLS.find((x) => x.name === params?.name);
      if (!t) return send({ jsonrpc: '2.0', id, error: { code: -32602, message: `unknown tool ${params?.name}` } });
      try { const out = await t.run(params.arguments || {}); return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out, null, 1) }] } }); }
      catch (e) { return send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: e.message }] } }); }
    }
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } });
  } catch (e) { send({ jsonrpc: '2.0', id, error: { code: -32603, message: e.message } }); }
});
