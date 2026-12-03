import { askLensWallet, isEvmAddress } from './asklens.js';

// MONEY OWED pre-pay check: before an agent pays a software vendor, check what that plan actually promises
// and whether the vendor has kept it. It blocks the payment when the plan has no SLA or the vendor keeps
// missing its promise, and holds it when the terms cannot be checked. When the payment goes ahead, the same
// plan goes on the monthly watch, so the delivery is checked and any credit is claimed.

export const RULES = {
  months: 6,            // closed months looked at (quarters for quarterly SLAs: 4)
  quarters: 4,
  block_if_missed: 3,   // missed in at least this many of them -> block
  min_checked: 3,       // fewer periods checkable than this -> hold
};

// closed periods before `now`, newest first
export function closedPeriods(kind, n, now = new Date()) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const out = [];
  for (let k = 1; k <= n; k++) {
    if (kind === 'quarter') { const t = y * 4 + Math.floor(m / 3) - k; out.push(`${Math.floor(t / 4)}-Q${(t % 4) + 1}`); }
    else { const d = new Date(Date.UTC(y, m - k, 1)); out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); }
  }
  return out;
}

const money = (n) => `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

// req = { vendor, plan, amount, regions: [] }; io = { getJson(path), postJson(path, body), pay (optional) }
export async function prepayCheck(req, io, { now = new Date(), rules = RULES } = {}) {
  const out = { vendor: req.vendor, plan: req.plan || null, amount_usd: req.amount ?? null, checked_at: now.toISOString(), history: [] };
  const done = (decision, reason, extra = {}) => Object.assign(out, { decision, reason }, extra);
  let card;
  try { card = await io.getJson(`/api/cards/${encodeURIComponent(req.vendor)}`); }
  catch (e) { return done('HOLD', `MONEY OWED has no SLA card for ${req.vendor}, so what this plan promises cannot be checked (${e.message}). Read the contract before paying.`); }
  out.vendor_name = card.name; out.sla_url = card.sla_url;
  const none = (card.no_sla_plans || []).find((x) => x.plan === req.plan);
  if (none) {
    out.plan_label = none.label;
    return done('BLOCK', `${none.label} has no SLA: no uptime promise and no credit if it goes down.`, {
      quote: none.quote, plans_with_sla: card.plans.map((p) => ({ plan: p.plan, label: p.label })),
    });
  }
  const plan = req.plan ? card.plans.find((p) => p.plan === req.plan) : card.plans.length === 1 ? card.plans[0] : null;
  if (!plan) {
    return done('HOLD', req.plan ? `${card.name} has no plan "${req.plan}" on its SLA card. Plans with an SLA: ${card.plans.map((p) => p.plan).join(', ')}.` : `${card.name} has several plans; say which one you are paying for: ${card.plans.map((p) => p.plan).join(', ')}.`);
  }
  out.plan = plan.plan; out.plan_label = plan.label;
  out.promise = plan.services.map((s) => ({ service: s.service, threshold_pct: s.threshold_pct, quote: s.threshold_quote }));
  if (plan.per_region && !req.regions?.length) return done('HOLD', `${card.name} promises uptime per region: say which regions you will run in.`);
  const kind = plan.period === 'quarter' ? 'quarter' : 'month';
  const periods = closedPeriods(kind, kind === 'quarter' ? rules.quarters : rules.months, now);
  for (const period of periods) {
    try {
      const r = await io.postJson('/api/check', { vendor: req.vendor, plan: plan.plan, period, regions: req.regions?.join(',') || undefined, evidence: 'none' });
      const missed = r.services.filter((s) => s.credit_pct > 0);
      out.history.push({ period, missed: missed.length > 0, id: r.id, services: missed.map((s) => ({ service: s.service, uptime_pct: s.uptime_pct, threshold_pct: s.threshold_pct, covered_minutes: s.covered_minutes, credit_pct: s.credit_pct })) });
    } catch (e) {
      if (/TERMS_CHANGED|rule card failed its check/.test(e.message)) return done('HOLD', `${card.name} changed its SLA text since MONEY OWED last read it; the promise must be re-read before paying (${card.sla_url}).`);
      out.history.push({ period, error: e.message });
    }
  }
  const checked = out.history.filter((h) => !h.error);
  const missed = checked.filter((h) => h.missed);
  out.missed = missed.length; out.checked = checked.length;
  const unit = kind === 'quarter' ? 'quarters' : 'months';
  if (checked.length < rules.min_checked) return done('HOLD', `Only ${checked.length} of the last ${periods.length} ${unit} could be checked; not enough record to judge ${card.name}.`);
  if (missed.length >= rules.block_if_missed) {
    return done('BLOCK', `${card.name} missed its ${plan.label} promise in ${missed.length} of the last ${checked.length} ${unit} (${missed.map((h) => h.period).join(', ')}). It keeps breaking the SLA you would be paying for.`);
  }
  const note = missed.length ? `${card.name} missed its promise in ${missed.length} of the last ${checked.length} ${unit} (${missed.map((h) => h.period).join(', ')}); a credit was owed each time.` : `${card.name} kept its ${plan.label} promise in all of the last ${checked.length} ${unit}.`;
  done('ALLOW', note);
  // a bill that asks to be paid to a wallet: AskLens checks that address before anything is paid
  if (req.pay_to) {
    if (!isEvmAddress(req.pay_to)) return done('HOLD', `The bill asks to be paid to "${String(req.pay_to).slice(0, 80)}", which is not a wallet address that can be checked (0x and 40 hex characters). Confirm the address with ${card.name} before paying.`);
    const w = await (io.checkWallet || askLensWallet)(req.pay_to.trim(), { chain: req.chain || 'eth' });
    out.pay_to_check = { ...w, by: 'AskLens' };
    if (w.status === 'dangerous') return done('BLOCK', `AskLens flagged the wallet this bill asks to be paid to (${w.address}): ${w.label || 'high risk'}${w.reason ? `. ${w.reason}` : ''}. Do not pay it; confirm the address with ${card.name} another way.`);
    if (w.status !== 'safe') return done('HOLD', `${note} The wallet this bill asks to be paid to (${w.address}) could not be checked by AskLens just now${w.reason ? ` (${w.reason.replace(/[.\s]+$/, '')})` : ''}; run the check again before paying.`);
    out.reason = `${note} No scam signs found by AskLens on the wallet it is paid to (${w.address}). A clean wallet does not prove it belongs to ${card.name}; confirm the address with ${card.name} if it is new to you.`;
  }
  // pay: only through a connected payment method; nothing is ever paid without one
  if (io.pay && req.amount != null) {
    try { out.payment = await io.pay({ vendor: req.vendor, vendor_name: card.name, plan: plan.plan, amount_usd: req.amount }); }
    catch (e) { out.payment = { status: 'FAILED', error: e.message }; }
  } else {
    out.payment = { status: 'NOT_PAID', why: `your payment for this plan was not sent: ${req.amount == null ? 'no amount given' : 'no payment method connected'}` };
  }
  out.watch = { vendor: req.vendor, plan: plan.plan, ...(req.amount != null && { spend: Number(req.amount) }), ...(req.regions?.length && { regions: req.regions }) };
  return out;
}

export function prepayText(r, { watching = false } = {}) {
  const head = { ALLOW: 'PAY', BLOCK: 'DO NOT PAY', HOLD: 'HOLD' }[r.decision];
  const who = r.plan_label ? (r.vendor_name && !r.plan_label.startsWith(r.vendor_name) ? `${r.vendor_name} ${r.plan_label}` : r.plan_label) : `${r.vendor_name || r.vendor}${r.plan ? ` ${r.plan}` : ''}`;
  const lines = [`${head}: ${who}${r.amount_usd != null ? `, ${money(r.amount_usd)}` : ''}`, `  ${r.reason}`];
  if (r.quote) lines.push(`  The SLA text: "${r.quote}"`);
  if (r.plans_with_sla) lines.push(`  Plans with an SLA: ${r.plans_with_sla.map((p) => p.label).join(', ')}.`);
  if (r.promise && r.decision !== 'HOLD') lines.push(`  Promise: ${r.promise.map((p) => `${p.service} ${p.threshold_pct}%`).join(', ')}.`);
  for (const h of r.history.filter((x) => x.missed)) lines.push(`  ${h.period}: ${h.services.map((s) => `${s.service} ${s.uptime_pct}% (${s.covered_minutes} min down)`).join(', ')}`);
  if (r.pay_to_check) lines.push(`  Pay-to wallet ${r.pay_to_check.address} (${r.pay_to_check.chain}), AskLens: ${{ safe: 'no scam signs found', dangerous: 'flagged', unchecked: 'not checked' }[r.pay_to_check.status] || r.pay_to_check.status}${r.pay_to_check.signal_hash ? `, Telegraph answer ${r.pay_to_check.signal_hash}` : ''}.`);
  if (r.payment) lines.push(r.payment.status === 'NOT_PAID' ? `  Payment: ${r.payment.why.replace('your payment for this plan was not sent: ', 'not made (')}).` : `  Payment: ${r.payment.status}${r.payment.reference ? ` ${r.payment.reference}` : ''}${r.payment.error ? ` (${r.payment.error})` : ''}.`);
  if (r.watch && !watching) lines.push(`  Delivery check: moneyowed watch add ${r.watch.vendor} --plan ${r.watch.plan}${r.watch.spend ? ` --spend ${r.watch.spend}` : ''}${r.watch.regions ? ` --region ${r.watch.regions.join(',')}` : ''}`);
  return lines.join('\n');
}
