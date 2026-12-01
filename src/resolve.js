// Customer resolution: a customer's message about an outage, a refund or a credit, resolved against the vendor's
// written SLA. A language model (Tencent Hunyuan by default) reads the message and writes the reply; plain code
// makes the decision. The model's reading is checked against the vendor list before use, and its reply is checked
// so that every number in it comes from the decision. A reply that adds a number is replaced by a fixed one.

export const DEFAULT_MODEL = 'tencent/hy4';

// OpenAI-compatible chat call (OpenRouter by default). Returns { content, usage, cost_usd, seconds, model }.
export function makeLlm({ apiKey = process.env.OPENROUTER_API_KEY, model = process.env.MONEYOWED_LLM_MODEL || DEFAULT_MODEL,
  base = process.env.MONEYOWED_LLM_BASE || 'https://openrouter.ai/api/v1', fetchImpl = fetch } = {}) {
  if (!apiKey) return null;
  return async (messages, { maxTokens = 2000 } = {}) => {
    const t0 = Date.now();
    for (let attempt = 0; ; attempt++) {
      const r = await fetchImpl(`${base}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, temperature: 0, max_tokens: maxTokens, ...(base.includes('openrouter.ai') ? { reasoning: { enabled: false } } : {}) }) });
      if ((r.status === 429 || r.status >= 500) && attempt < 2) { await new Promise((ok) => setTimeout(ok, 5000)); continue; }
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(`model call failed: ${d.error?.message || `HTTP ${r.status}`}`);
      return { content: d.choices?.[0]?.message?.content || '', usage: d.usage || {}, cost_usd: Number(d.usage?.cost || 0), seconds: (Date.now() - t0) / 1000, model };
    }
  };
}

const firstJson = (s) => { const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b < a) return null; try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; } };

export function readPrompt(vendors, today) {
  const list = vendors.map((v) => `${v.vendor} (${v.name}): plans ${v.plans.map((p) => `${p.plan} = ${p.label}, measured per ${p.period}`).join('; ')}${v.regions ? `; regions ${v.regions.join(', ')}` : ''}`).join('\n');
  return `You read a customer's message about a software or cloud vendor: an outage, downtime, a refund or a service credit.
Today is ${today} (UTC). Return ONE JSON object only:
{"vendor": "<id from the list, or null if the vendor is not in it>", "vendor_named": "<vendor as the customer wrote it>",
 "plan": "<plan id from that vendor's list, or the plan name as the customer wrote it, or null>",
 "period": "<YYYY-MM for vendors measured per month, YYYY-Qn for vendors measured per quarter, or null>",
 "spend_usd": <the customer's bill for that period in USD as a number, or null>,
 "regions": ["<cloud regions named, e.g. us-east-1>"], "customer": "<customer company name or null>",
 "missing": ["<each of vendor, period, plan that the message does not give>"]}
Turn relative dates ("last month", "last quarter") into the period using today's date. If the customer gives a yearly
bill and the vendor is measured per month, divide by 12; per quarter, divide by 4. Never invent a period, plan or amount
the message does not give. Vendors:
${list}`;
}

export function replyPrompt() {
  return `You write the reply a support team sends to a customer about a service credit. Use ONLY the facts given.
Do not add, change or round any number, date or percentage, and do not use any number that is not in the facts.
Say the decision first, then the reason in one or two sentences, then what happens next. Plain words, no headings,
no bullet points, under 120 words. Sign off as "Customer Support".`;
}

const num = (x) => Number(String(x).replace(/[,$%]/g, ''));
// every number a reply may use: the facts' numbers, their parts, and the dates' day, month and year
export function allowedNumbers(facts) {
  const out = new Set();
  const add = (v) => { if (v == null) return; const n = num(v); if (Number.isFinite(n)) { out.add(n); } };
  const walk = (v) => {
    if (v == null) return;
    if (typeof v === 'number') return add(v);
    if (typeof v === 'string') { for (const m of v.match(/\d[\d,]*(?:\.\d+)?/g) || []) add(m); return; }
    if (Array.isArray(v)) return v.forEach(walk);
    if (typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(facts);
  return out;
}

export function numberGuard(reply, facts) {
  const ok = allowedNumbers(facts);
  const dates = new Set(JSON.stringify(facts).match(/\d{4}-\d{2}(?:-\d{2})?|\d{4}-Q[1-4]/g) || []);
  const text = reply.replace(/https?:\/\/\S+/g, ' ');
  // whole dates and periods must be ones in the facts; then every other stand-alone number must be too
  const badDates = (text.match(/\d{4}-\d{2}(?:-\d{2})?|\d{4}-Q[1-4]/g) || []).filter((d) => !dates.has(d));
  const rest = text.replace(/\d{4}-\d{2}(?:-\d{2})?|\d{4}-Q[1-4]/g, ' ');
  // digits inside a name (us-central1, hy4) are not amounts; only stand-alone numbers are checked
  const badNums = (rest.match(/(?<![A-Za-z0-9_])\d[\d,]*(?:\.\d+)?(?![A-Za-z_\d])/g) || []).filter((m) => !ok.has(num(m)));
  const unexpected = [...new Set([...badDates, ...badNums])];
  return { ok: unexpected.length === 0, unexpected };
}

const fmtUsd = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

export function templateReply(f) {
  const s = f.services?.[0];
  const why = s ? `${s.service} was at ${s.uptime_pct}% against the ${s.threshold_pct}% in ${f.vendor}'s SLA for ${f.period}, with ${s.covered_minutes} minutes of counted outage.` : '';
  const amount = f.credit_usd != null ? `${fmtUsd(f.credit_usd)} (${f.credit_pct}% of the bill)` : `${f.credit_pct}% of the bill for the period`;
  const t = {
    ENTITLED: () => `You are entitled to a service credit of ${amount}. ${why} The last day to claim is ${f.last_day_to_claim}. Customer Support`,
    NOT_ENTITLED: () => `No service credit is due. ${why} That meets the promise, so the SLA gives no credit. Customer Support`,
    WINDOW_CLOSED: () => `A credit of ${amount} was due, but the last day to claim was ${f.last_day_to_claim}, so the SLA no longer allows it. ${why} Customer Support`,
    PERIOD_OPEN: () => `${f.period} has not ended, so no final answer is possible yet. ${why} Customer Support`,
    NO_SLA: () => `${f.plan} has no SLA, so no service credit applies. The SLA covers only: "${f.quote}". Customer Support`,
    NOT_COVERED: () => `We cannot check ${f.vendor_named}'s terms automatically. A person will review your request. Customer Support`,
    NEED_INFO: () => `To check this we need: ${f.missing.join(', ')}. Customer Support`,
  };
  return t[f.decision]();
}


// "last month", "this quarter" and the like are worked out in code from today's date, never by the model
export function relativePeriod(message, kind, today) {
  const m = String(message).toLowerCase().match(/\b(last|previous|past|this|current)\s+(month|quarter)\b/);
  if (!m) return null;
  const [y, mo] = today.split('-').map(Number);
  const back = /this|current/.test(m[1]) ? 0 : 1;
  if (m[2] === 'month' && kind === 'month') { const d = new Date(Date.UTC(y, mo - 1 - back, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }
  if (m[2] === 'quarter' && kind === 'quarter') { const q = Math.floor((mo - 1) / 3) - back; const yy = y + Math.floor(q / 4); return `${yy}-Q${((q % 4) + 4) % 4 + 1}`; }
  return null;
}

const CODE = { OWED: 'ENTITLED', NOT_OWED: 'NOT_ENTITLED', WINDOW_CLOSED: 'WINDOW_CLOSED', PERIOD_OPEN: 'PERIOD_OPEN' };

// io = { getJson(path), postJson(path, body), llm, api (for links), today (YYYY-MM-DD, optional), askTelegraph (optional) }
export async function resolveComplaint(message, io) {
  const t0 = Date.now();
  const spent = { model_usd: 0, telegraph_usd: 0, calls: 0 };
  const call = async (msgs) => { const r = await io.llm(msgs); spent.model_usd += r.cost_usd; spent.calls++; return r; };
  const today = io.today || new Date().toISOString().slice(0, 10);
  const vendors = await io.getJson('/api/vendors');
  const read = await call([{ role: 'system', content: readPrompt(vendors, today) }, { role: 'user', content: message }]);
  const x = firstJson(read.content) || {};
  const v = vendors.find((c) => c.vendor === x.vendor);
  let facts;
  if (!v) {
    facts = { decision: 'NOT_COVERED', vendor_named: x.vendor_named || 'this vendor' };
    if (io.askTelegraph && x.vendor_named && x.period) {
      const p = await io.askTelegraph({ intent: 'SLA_COMPLIANCE_GENERAL', question: `Did ${x.vendor_named} meet its uptime SLA for ${x.period}? Give the uptime percentage.`, service: x.vendor_named, period: x.period });
      spent.telegraph_usd += p.paid_usd || 0;
      facts.second_source = { from: `Telegraph miner ${p.miner_name || p.miner_id}`, uptime_pct: p.answer?.uptime_pct ?? null, paid_usd: p.paid_usd, answer_sha256: p.answer_sha256 };
    }
  } else {
    let plan = v.plans.find((p) => p.plan === x.plan) || (v.plans.length === 1 ? v.plans[0] : null);
    const missing = [];
    // backstop: a plan named in the message ("Jira Standard", "Enterprise E1") is matched in code if the model dropped it
    const said = (label, id) => new RegExp(`\\b(${[label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), label.split(' ').pop(), id].join('|')})\\b`, 'i').test(message);
    if (!plan && !x.plan) {
      const hit = v.plans.find((p) => said(p.label, p.plan));
      if (hit) plan = hit;
      else {
        const card = await io.getJson(`/api/cards/${encodeURIComponent(v.vendor)}`);
        const nos = (card.no_sla_plans || []).find((n) => said(n.label, n.plan));
        if (nos) x.plan = nos.plan;
      }
    }
    if (!plan && x.plan) {
      const card = await io.getJson(`/api/cards/${encodeURIComponent(v.vendor)}`);
      const said = String(x.plan).toLowerCase();
      const nos = (card.no_sla_plans || []).find((n) => n.plan === said || n.label.toLowerCase().includes(said));
      if (nos) facts = { decision: 'NO_SLA', vendor: v.name, plan: nos.label, quote: nos.quote };
      else missing.push(`which ${v.name} plan (${v.plans.map((p) => p.label).join(' or ')})`);
    } else if (!plan) missing.push(`which ${v.name} plan (${v.plans.map((p) => p.label).join(' or ')})`);
    const kind = plan?.period || v.plans[0].period;
    const rel = relativePeriod(message, kind, today);
    if (rel) x.period = rel;
    const periodOk = kind === 'quarter' ? /^\d{4}-Q[1-4]$/.test(x.period || '') : /^\d{4}-(0[1-9]|1[0-2])$/.test(x.period || '');
    if (!facts && !periodOk) missing.push(kind === 'quarter' ? 'the quarter (for example 2026-Q3)' : 'the month (for example 2026-10)');
    const key = (r) => String(r).toLowerCase().replace(/[^a-z0-9]/g, '');
    const regions = (x.regions || []).map((r) => (v.regions || []).find((k) => key(k) === key(r))).filter(Boolean);
    if (!facts && v.plans[0].per_region && !regions.length) missing.push(`the region (${(v.regions || []).slice(0, 4).join(', ')} ...)`);
    x.regions = regions;
    if (!facts && missing.length) facts = { decision: 'NEED_INFO', vendor: v.name, missing };
    if (!facts) {
      const r = await io.postJson('/api/check', { vendor: v.vendor, plan: plan.plan, period: x.period, spend: x.spend_usd ?? undefined, regions: (x.regions || []).join(',') || undefined, evidence: 'none' });
      facts = { decision: CODE[r.code] || r.code, vendor: r.vendor_name, plan: r.plan_label, period: r.period, credit_usd: r.credit_usd_total ?? null,
        credit_pct: Math.max(0, ...r.services.map((s) => s.credit_pct || 0)), last_day_to_claim: r.last_day || null,
        services: r.services.map((s) => ({ service: s.service, uptime_pct: s.uptime_pct, threshold_pct: s.threshold_pct, covered_minutes: s.covered_minutes, credit_pct: s.credit_pct })),
        regions: x.regions.length ? x.regions : undefined, check_id: r.id, page: `${io.api}/check/${r.id}`, proof: `${io.api}/check/${r.id}/proof.json` };
    }
  }
  let reply, source = 'model', guard = { ok: true, unexpected: [] };
  try {
    const w = await call([{ role: 'system', content: replyPrompt() }, { role: 'user', content: `Customer's message:\n${message}\n\nFacts (JSON):\n${JSON.stringify(facts)}` }]);
    reply = w.content.trim();
    guard = numberGuard(reply, { ...facts, message_numbers: [] });
    if (!reply || !guard.ok) { reply = templateReply(facts); source = 'fixed'; }
  } catch (e) { reply = templateReply(facts); source = 'fixed'; guard = { ok: false, unexpected: [], error: e.message }; }
  return { decision: facts.decision, read: x, facts, reply, reply_source: source, guard, cost_usd: +(spent.model_usd + spent.telegraph_usd).toFixed(6), model_usd: +spent.model_usd.toFixed(6), telegraph_usd: spent.telegraph_usd, model_calls: spent.calls, model: read.model, seconds: (Date.now() - t0) / 1000 };
}
