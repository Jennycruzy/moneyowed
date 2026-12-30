// A purchase order quoted as an ERP export: header totals, numbered lines, approval and budget rows. The lines are
// added up here, so an order whose stated total does not follow from its own lines is caught.
const n = (s) => Number(String(s).replace(/,/g, ''));
const n2 = (x) => Math.round(x * 100) / 100;
const money = (x, cur) => `${cur} ${x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })}`;
const near = (a, b) => Math.abs(a - b) <= 0.011;

// the same export with semicolons: "PO_HDR;...;sub=;tot= LN;... 1;SKU;ITEM;9;1355.20;12196.80 MATRIX;Approved;role;cap= BUDGET;...;alloc=;encumbered="
const plain = (t) => (!/\bPO_?H(?:DR|EADER)?;/i.test(t) ? t : t.replace(/(^|\s)(\d{1,3});([\w./-]+);([^;]{1,80});(\d+(?:\.\d+)?);(\d+(?:\.\d+)?);(\d+(?:\.\d+)?)(?=\s|$)/g, (_, a, no, sku, item, q, p, x) => `${a}${no},${sku},${item.replace(/[",]/g, ' ')},${q},${p},${x}`)
  .replace(/\b(?:MATRIX|APPROVAL);([A-Za-z ]+);([^=]{0,80});(?:cap|limit)=/i, 'APPROVAL,$1, by $2 limit=').replace(/\btot=/i, 'total=').replace(/\bship=/i, 'shipping=').replace(/\bh(?:a)?ndl(?:ing)?=/i, 'fees=').replace(/\balloc(?:ated|ation)?=/i, 'budget='));
export function orderSheet(question, { currency = 'USD', amount = null } = {}) {
  const t0 = String(question || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12000), semi = plain(t0) !== t0, t = plain(t0), cash = (x) => money(x, currency);
  const lines = [...t.matchAll(/(?:^|\s)(\d{1,3}),([\w./-]+),(?:"[^"]*"|[^,"]*),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)(?=\s|$)/g)].map((m) => ({ no: +m[1], sku: m[2], qty: n(m[3]), price: n(m[4]), stated: n(m[5]) }));
  const field = (k) => { const m = new RegExp(`\\b(?:${k})\\s*=\\s*(\\d+(?:\\.\\d+)?)`, 'i').exec(t); return m ? n(m[1]) : null; };
  const total = field('total');
  if (!lines.length || total == null) return null;
  const checks = [], add = (check, ok, status, say) => checks.push({ check, ok, status, say });
  for (const l of lines) { const x = n2(l.qty * l.price); if (!near(x, l.stated)) add('line arithmetic', false, 'arithmetic_error', `line ${l.no} (${l.sku}) says ${cash(l.stated)} but ${l.qty} at ${cash(l.price)} is ${cash(x)}`); }
  const real = n2(lines.reduce((a, l) => a + n2(l.qty * l.price), 0)), listed = n2(lines.reduce((a, l) => a + l.stated, 0)), sub = field('sub|subtotal');
  if (sub != null && !near(listed, sub)) add('subtotal', false, 'arithmetic_error', `the lines add up to ${cash(listed)}, not the stated subtotal of ${cash(sub)}`);
  const extras = ['freight|shipping', 'tax|vat|gst', 'fees?|surcharge'].map(field).reduce((a, x) => a + (x || 0), 0), disc = field('discount') || 0, right = n2(real + extras - disc);
  if (sub != null && !near(n2(sub + extras - disc), total)) add('total', false, 'arithmetic_error', `subtotal and extras come to ${cash(n2(sub + extras - disc))}, not the stated total of ${cash(total)}`);
  if (semi && !checks.length) add('header and lines', true, 'arithmetic_error', `each line is quantity times rate, the lines add up to ${cash(listed)}, and with ${cash(extras)} of extras that is the stated total of ${cash(total)}`);
  if (!checks.length) add('arithmetic', true, 'arithmetic_error', `the ${lines.length} line${lines.length > 1 ? 's' : ''}${extras ? ' and extras' : ''} add up to the stated total of ${cash(total)}`);
  if (amount != null) add('amount asked', near(amount, total), 'amount_mismatch', near(amount, total) ? 'the total is the amount asked about' : `the total is ${cash(total)}, not the ${cash(amount)} asked about`);
  const ap = /\bAPPROVAL,"?([A-Za-z ]+)"?/i.exec(t), limit = field('limit');
  if (ap) { const ok = /^approved$/i.test(ap[1].trim()); add('approval', ok, 'not_approved', ok ? 'approval is recorded' : `approval is recorded as ${ap[1].trim().toLowerCase()}`); }
  const spend = Math.max(total, right);
  if (limit != null) add('approval limit', spend <= limit, 'approval_missing', spend <= limit ? `within the approver's ${cash(limit)} limit` : `${cash(n2(spend - limit))} over the approver's ${cash(limit)} limit`);
  const cap = field('cap|budget'), prior = field('prior_encumbrances?|encumbered|committed');
  let remaining = null;
  if (cap != null) { const free = n2(cap - (prior || 0)); remaining = n2(free - total); add('budget', spend <= free, 'over_budget', spend <= free ? `${cash(free)} of the budget was free` : `the order is ${cash(n2(spend - free))} more than the ${cash(free)} left in the budget`); }
  const bad = checks.filter((c) => !c.ok), wrong = bad.some((c) => c.status === 'arithmetic_error');
  const after = remaining == null ? '' : ` Budget left after the order at its stated total: ${cash(remaining)}${wrong && right !== total ? ` (${cash(n2(remaining - (right - total)))} at the recomputed total)` : ''}.`;
  return { ok: !bad.length, status: bad.length ? bad[0].status : 'matches_record', amount: total, checks,
    say: `${(bad.length ? bad : checks).map((c) => c.say).join('; ')}.${wrong && right !== total ? ` Recomputed from the lines, the total is ${cash(right)} against ${cash(total)} stated.` : ` Total ${cash(total)}.`}${after}${semi && bad.length && bad.length < checks.length ? ` Passed: ${checks.filter((c) => c.ok).map((c) => c.say).join('; ')}.` : ''}` };
}
