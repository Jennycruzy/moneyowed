// Scores `moneyowed resolve` on the fixed customer messages in evidence/tencent/cases.json.
// The right answer for each message is the MONEY OWED check run on the fields the message gives (written down
// in the case before any run), or the decision written in the case (NO_SLA, NOT_COVERED, NEED_INFO).
//   OPENROUTER_API_KEY=... node scripts/resolve-eval.js [--model tencent/hy4] [--out evidence/tencent/result-hy4.json]
import fs from 'node:fs';
import { resolveComplaint, makeLlm } from '../src/resolve.js';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const model = flag('model', 'tencent/hy4');
const out = flag('out', `evidence/tencent/result-${model.split('/').pop()}.json`);
const api = process.env.MONEYOWED_API || 'https://moneyowed.38-49-216-59.sslip.io';
const TODAY = '2026-12-01'; // the date the cases were written; "last month" means 2026-11
const call = async (p, init) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${api}${p}`, init);
    if ((r.status === 429 || r.status === 503) && attempt < 12) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
    const j = await r.json();
    if (!r.ok) throw new Error(`${j.code ? `${j.code}: ` : ''}${j.error?.message || j.error || `HTTP ${r.status}`}`);
    return j;
  }
};
const io = { api, today: TODAY, llm: makeLlm({ model }), getJson: (p) => call(p), postJson: (p, b) => call(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) };
if (!io.llm) { console.error('Set OPENROUTER_API_KEY'); process.exit(2); }
const CODE = { OWED: 'ENTITLED', NOT_OWED: 'NOT_ENTITLED', WINDOW_CLOSED: 'WINDOW_CLOSED', PERIOD_OPEN: 'PERIOD_OPEN' };

const cases = JSON.parse(fs.readFileSync('evidence/tencent/cases.json', 'utf8'));
const rows = [];
for (const c of cases) {
  const e = c.expect;
  let want;
  if (e.decision) want = { decision: e.decision };
  else {
    const r = await io.postJson('/api/check', { vendor: e.vendor, plan: e.plan, period: e.period, spend: e.spend_usd, regions: (e.regions || []).join(',') || undefined, evidence: 'none' });
    want = { decision: CODE[r.code], credit_usd: r.credit_usd_total ?? null, last_day_to_claim: r.last_day || null };
  }
  let got, error = null;
  try { got = await resolveComplaint(c.message, io); } catch (err) { error = err.message; }
  const readOk = e.decision ? null : Boolean(got && got.read.vendor === e.vendor && (got.facts.plan ? true : false) && got.read.period === e.period && Number(got.read.spend_usd) === e.spend_usd);
  const right = Boolean(got && got.decision === want.decision && (want.credit_usd === undefined || got.facts.credit_usd === want.credit_usd) && (want.last_day_to_claim === undefined || got.facts.last_day_to_claim === want.last_day_to_claim));
  rows.push({ id: c.id, want, got: got && { decision: got.decision, read: got.read, credit_usd: got.facts.credit_usd ?? null, last_day_to_claim: got.facts.last_day_to_claim ?? null, reply: got.reply, reply_source: got.reply_source, guard: got.guard, cost_usd: got.cost_usd, seconds: got.seconds }, read_right: readOk, resolution_right: right, error });
  console.log(`${String(c.id).padStart(2)} ${right ? 'right' : 'WRONG'}  want ${want.decision}${want.credit_usd != null ? ` $${want.credit_usd}` : ''}  got ${got?.decision ?? error}${got?.facts?.credit_usd != null ? ` $${got.facts.credit_usd}` : ''}  reply ${got?.reply_source}  $${got?.cost_usd?.toFixed(5)}  ${got?.seconds?.toFixed(1)} s`);
}
const n = rows.length, ok = rows.filter((r) => r.resolution_right).length;
const costs = rows.filter((r) => r.got).map((r) => r.got.cost_usd), secs = rows.filter((r) => r.got).map((r) => r.got.seconds).sort((a, b) => a - b);
const summary = { model, run_at: new Date().toISOString(), cases: n, resolutions_right: ok, model_replies_kept: rows.filter((r) => r.got?.reply_source === 'model').length, replies_replaced_for_numbers: rows.filter((r) => r.got?.reply_source === 'fixed' && r.got.guard.unexpected?.length).length,
  cost_usd_total: +costs.reduce((a, b) => a + b, 0).toFixed(5), cost_usd_per_case: +(costs.reduce((a, b) => a + b, 0) / costs.length).toFixed(5), median_seconds: secs[Math.floor(secs.length / 2)] };
fs.writeFileSync(out, JSON.stringify({ summary, rows }, null, 1));
console.log(JSON.stringify(summary, null, 1));
