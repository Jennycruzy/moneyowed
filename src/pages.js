// Every page after the landing page: check, result, claim, record, evidence, sample invoice.
// Same type, colour and layout language as the landing page. Server-rendered; small progressive JS in static/app.js.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { listCards } from './cards.js';
import { NOT_COVERED, RPC_PROVIDERS, CHAIN_NAMES } from './vendors.js';
import { draftClaim } from './claim.js';
import { fmtCoin, COINS } from './argus.js';
import { page, phead, esc, money, pct, dt, dayOnly, longDay, closesAt, badge, asset } from './views.js';
import { lastDay, checkCredit, asOf } from './engine.js';
import { steadyLine, steadyShort } from './steady.js';
import { MINERS } from './minerlist.js';
// Checks saved before last_day existed still read right.
const lastOf = (r) => r.last_day || lastDay(r.deadline, r.period_utc_offset_hours || 0);

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const unit = (period) => (String(period).includes('Q') ? 'quarter' : 'month');
// "GitHub" + "GitHub Enterprise Cloud" -> "Enterprise Cloud"; keeps the plan readable next to the vendor name.
const planOnly = (vendor, label) => String(label || '').replace(new RegExp(`^${vendor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`), '') || label;
const windowCell = (deadline, last) => {
  if (!deadline) return '<span class="pill">not stated</span>';
  const open = new Date(deadline) > new Date();
  return `<span class="pill ${open ? 'pill-open' : ''}">${open ? 'last day' : 'closed, last day was'} ${longDay(last || lastDay(deadline))}</span>`;
};

export function makePages({ db, jobs, loadRecord, loadAccuracy = () => null, ROOT, DEFAULT_REGIONS, REGION_CHOICES, claimLinkView = () => null }) {
  // ---------- check form
  function checkForm(prefill = {}) {
    const cards = listCards();
    const rec = loadRecord();
    const open = (rec?.rows || []).filter((r) => r.owed && r.deadline && new Date(r.deadline) > new Date())
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 4);
    const vendorOpts = cards.map((c) => `<option value="${esc(c.vendor)}"${(prefill.vendor || 'github') === c.vendor ? ' selected' : ''} data-period="${esc(c.plans[0].period)}" data-region="${c.plans[0].per_region ? '1' : ''}" data-plans="${esc(JSON.stringify(c.plans.map((p) => [p.plan, p.label])))}">${esc(c.name)}</option>`).join('');
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    const qNow = Math.floor(now.getUTCMonth() / 3), lastQuarter = qNow === 0 ? `${now.getUTCFullYear() - 1}-Q4` : `${now.getUTCFullYear()}-Q${qNow}`;
    const chosen = cards.find((c) => c.vendor === (prefill.vendor || 'github')), lastPeriod = chosen?.plans[0].period === 'quarter' ? lastQuarter : lastMonth;
    return page('Check what you are owed', `${phead('Check', 'What does your vendor owe you?', 'Pick the vendor and the billing period. Add what you paid to see dollars. The answer comes from the vendor\'s own incident records and the vendor\'s own contract. On AWS, Google Cloud or Azure? <a href="/bill">Drop in your bill export</a> for the exact credit per service and region.')}
<div class="split">
  <form method="post" action="/check" class="panel form" id="checkform">
    <label class="f-wide"><span>Vendor</span><select name="vendor" required id="f-vendor">${vendorOpts}</select></label>
    <label><span>Plan</span><select name="plan" id="f-plan"><option value="">The vendor's plan with an SLA</option></select></label>
    <label><span>Billing period</span><input name="period" required id="f-period" value="${esc(prefill.period || lastPeriod)}"${prefill.period ? '' : ` data-auto="${lastPeriod}"`} placeholder="${lastPeriod}" autocomplete="off"><em id="f-period-hint">A month, written ${lastMonth}. GitHub bills SLAs per quarter: 2026-Q3.</em></label>
    <label><span>What you paid</span><span class="paid-row"><input name="spend" inputmode="decimal" placeholder="2000" autocomplete="off"><select name="paid_in" aria-label="Currency"><option>USD</option><option>USDC</option>${COINS.map((c) => `<option>${c}</option>`).join('')}</select></span><em>Optional. Gives the credit in that currency; a crypto bill is priced in dollars by Argus on Telegraph, USDC counts at $1.</em></label>
    <label class="f-wide"><span>Paid in USDC? The payment transaction</span><span class="paid-row"><input name="paid_tx" placeholder="0x… or a Solana signature" autocomplete="off"><select name="paid_chain" aria-label="Chain"><option value="base">Base</option><option value="solana">Solana</option><option value="ethereum">Ethereum</option></select></span><em>Optional. The bill is then read from the chain: amount, paying wallet and time. Choose USDC above.</em></label>
    <label class="f-wide" id="f-regions-wrap"><span>Your regions</span><input name="regions" id="f-regions" placeholder="us-east-1, eu-west-1"><em>AWS, Google Cloud and Azure credit each region separately.</em></label>
    <button class="btn f-wide">Check</button>
  </form>
  <aside class="side">
    <h2 class="side-h">What you get back</h2>
    <ol class="steps">
      <li><b>The verdict and the amount.</b> Owed or not, the credit tier, and the dollars if you gave your bill.</li>
      <li><b>Every incident in the period.</b> Counted or not, and the reason in the contract's terms.</li>
      <li><b>The contract sentence</b> each number comes from, word for word.</li>
      <li><b>The claim, drafted</b> in the vendor's format, with the last day to send it.</li>
      <li><b>Second opinions from Telegraph</b> agents, paid per answer, with receipts. And a proof file anyone can recompute offline.</li>
    </ol>
  </aside>
</div>
${open.length ? `<section class="block"><div class="block-head"><h2>Claims you can still make</h2><p>Breaches in the record whose claim window is still open.</p></div>
<div class="cards4">${open.map((r) => `<a class="mini" href="/check?vendor=${esc(r.vendor)}&amp;period=${esc(r.period)}"><span class="k">${esc(r.vendor_name)} · ${esc(r.period)}</span><span class="mini-num mono">${r.credit_pct}%</span><span>of the ${unit(r.period)}'s bill · ${esc(r.service)}</span><span class="fine">last day to claim ${longDay(r.last_day || lastDay(r.deadline))}</span></a>`).join('')}</div></section>` : ''}
<section class="block"><div class="block-head"><h2>Covered vendors</h2><p>Each has a written credit SLA and a public incident history a program can read. <a href="/evidence#not-covered">Not covered, and why</a>. Pay Alchemy, QuickNode or Infura? Their SLA is in your order form: <a href="/contract">bring your own SLA</a>. Renewing a vendor? See <a href="/renewal">its last year</a> first.</p></div>
<ul class="chips">${cards.map((c) => `<li>${esc(c.name)} <span>${esc(c.plans.map((p) => planOnly(c.name, p.label)).join(' · '))}</span></li>`).join('')}</ul></section>`, { active: 'check' });
  }

  // ---------- pricing: what it costs, what a check costs us, and the services that charge a share of credits
  function pricingPage() {
    const paid = db.allPurchases(2000).filter((x) => x.paid);
    const per = {};
    for (const x of paid) per[x.check_id] = (per[x.check_id] || 0) + x.cost_usd;
    const costs = Object.values(per).sort((a, b) => a - b);
    const med = costs.length ? costs[Math.floor(costs.length / 2)] : null;
    const sales = db.allSales?.(5000) || [];
    const row = (a, b, c, d) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td><td>${d}</td></tr>`;
    const sold = (kind) => { const xs = sales.filter((x) => x.product === kind); return { n: xs.length, usd: xs.reduce((t, x) => t + x.amount_usd, 0) }; };
    const chk = sold('check'), pack = sold('renewal');
    const spent = costs.reduce((t, x) => t + x, 0);
    const live = `<section class="block" id="numbers"><div class="block-head"><h2>The numbers on this server, now</h2><p>Read from this server's own records each time the page loads. <a href="/sales.json">Every sale</a> and <a href="/purchases.json">every Telegraph purchase</a> are public, each with its transaction.</p></div>
<div class="tscroll"><table class="ev-t"><thead><tr><th></th><th class="num">Sold</th><th class="num">Revenue</th><th>What each one costs us</th></tr></thead><tbody>
<tr><td>Checks sold over x402 ($0.05)</td><td class="num mono">${chk.n}</td><td class="num mono">${money(chk.usd)}</td><td>One Solana stamp, about 0.000005 SOL; no Telegraph answers, no model call</td></tr>
<tr><td>Renewal packs sold over x402 ($0.25)</td><td class="num mono">${pack.n}</td><td class="num mono">${money(pack.usd)}</td><td>One stamp per period checked (twelve for a monthly plan), at most about 0.00006 SOL</td></tr>
<tr><td>Free checks on this site that bought Telegraph answers</td><td class="num mono">${costs.length}</td><td class="num mono">$0.00</td><td>${costs.length ? `${money(spent)} in total, ${money(med)} median a check; at most $0.20 per visitor a day` : 'at most $0.20 per visitor a day'}</td></tr>
</tbody></table></div></section>`;
    return page('Pricing', `${phead('Pricing', 'Free to check. Five cents for an agent. No share of your credits.', 'The credit is yours: MONEY OWED never takes a cut of it. People check for free on this site; agents and scripts pay $0.05 a check, or $0.25 for a vendor\'s whole year, in USDC over x402, with no account.')}
<div class="stats"><div><p class="big mono">$0</p><p>A check on this site, a renewal pack, a claim draft, the proof file. Up to $0.20 of Telegraph answers per visitor a day are paid by us.</p></div><div><p class="big mono">$0.05</p><p>A check bought by an agent over x402, in USDC on Base or Solana: the full result, the proof file and its Solana stamp. <a href="/evidence#sales">Every sale</a>${sales.length ? ` (${sales.length} so far)` : ''}.</p></div><div><p class="big mono">$0.25</p><p>A renewal pack bought by an agent over x402: the vendor's last year against its own SLA, every period saved as a check with its proof file and Solana stamp.</p></div><div><p class="big mono">${med != null ? money(med) : '$0.03'}</p><p>What a check costs us: the median Telegraph answers bought per check${costs.length ? ` (${costs.length} checks on this server, at most ${money(costs[costs.length - 1])})` : ' on the live service'}. The decision is plain code on records we already hold: no model call. A proof stamp costs about 0.000005 SOL.</p></div></div>
${live}
<section class="block"><div class="block-head"><h2>Against the services that charge a share</h2><p>Their own published terms, read 4 December 2026.</p></div>
<div class="tscroll"><table class="ev-t"><thead><tr><th></th><th>MONEY OWED</th><th><a href="https://complaya.ai/prices" rel="noopener">Complaya</a></th><th><a href="https://slawitness.com/" rel="noopener">SLA Witness</a></th></tr></thead><tbody>
${row('Price', 'Free to check; $0.05 a check or $0.25 a renewal pack for agents', 'Annual platform fee (not listed) plus 20%, 18% or 15% of recovered credits', '25% of recovered credits, no monthly fee')}
${row('A year of Bitbucket Premium at $2,000 a month ($1,000 of credits)', '$0, or $0.25 for the renewal pack bought by an agent', '$200 (20%, their tier for spend under $5M), plus the platform fee', '$250')}
${row('Can you check the numbers yourself?', 'Yes: every result has a proof file that recomputes offline, and its fingerprint is on Solana', 'Not published ("immutable audit trails")', 'Not published')}
${row('Who sends the claim', 'You, from your own account; nothing is sent in your name', 'They file it', 'Drafted for one-click approval')}
${row('Status', 'Live, no sign-up', 'Book a demo', 'Waitlist')}
</tbody></table></div></section>
<section class="block"><div class="block-head"><h2>Where the money comes from</h2><p>Agents that manage a company's vendors buy checks the way they buy any data over x402: per call, no account, settled on chain. The engine's cost per check is a few cents of Telegraph answers, and a sold check skips them, so a $0.05 sale costs us about a tenth of a cent. A team preparing a renewal, or an agent doing it for them, pays $0.25 for the whole year.</p></div></section>`, { active: 'check' });
  }

  // ---------- renewal pack: the vendor's last year against its own contract
  function renewalForm(q = {}) {
    const cards = listCards();
    const opts = cards.map((c) => `<option value="${esc(c.vendor)}"${q.vendor === c.vendor ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    return page('Renewal pack', `${phead('Renewal pack', 'Renewing a vendor? See its year first.', 'The last twelve months (or four quarters) of the vendor against its own SLA: the periods it missed, the credits you are still owed, the credits whose window has closed, and each clause worth raising before you sign again.')}
<form method="get" action="/renewal" class="panel form">
  <label><span>Vendor</span><select name="vendor" required>${opts}</select></label>
  <label><span>What you pay per billing period (USD)</span><input name="spend" inputmode="decimal" placeholder="2000" autocomplete="off"><em>Optional. Gives the year's credits in dollars.</em></label>
  <button class="btn f-wide">Make the pack</button>
</form>`, { active: 'check' });
  }

  function renewalPage(k) {
    const S = k.summary;
    const unit = k.period_kind === 'quarter' ? 'quarter' : 'month';
    const head = S.periods_missed
      ? `${esc(k.vendor_name)} missed its promise in ${S.periods_missed} of ${S.periods_held} ${unit}s${S.credits_usd != null ? `, worth ${money(S.credits_usd)} in credits` : ''}.`
      : `${esc(k.vendor_name)} kept its promise in all ${S.periods_held} ${unit}s we hold.`;
    const open = S.still_claimable.length ? `<p><b>Still claimable:</b> ${S.still_claimable.map((r) => `${esc(r.period)}${r.credit_usd != null ? ` (${money(r.credit_usd)})` : ''}, last day ${esc(longDay(r.last_day))}`).join('; ')}.</p>` : '';
    const rows = k.rows.map((r) => r.note ? `<tr class="out"><td class="mono">${esc(r.period)}</td><td colspan="5">${esc(r.note)}</td></tr>`
      : `<tr><td class="mono"><a href="/check?vendor=${esc(k.vendor)}&amp;plan=${esc(k.plan)}&amp;period=${esc(r.period)}">${esc(r.period)}</a></td><td>${r.missed ? '<b>Missed</b>' : 'Kept'}</td><td class="mono">${pct(r.uptime_pct)}</td><td class="num mono">${r.covered_minutes}</td><td class="num mono">${r.credit_pct}%${r.credit_usd ? ` · ${money(r.credit_usd)}` : ''}</td><td>${r.missed ? (r.claim_open ? `open to ${esc(longDay(r.last_day))}` : r.code === 'WINDOW_CLOSED' ? 'window closed' : 'final soon') : ''}</td></tr>`).join('');
    const pts = k.points.map((x) => `<div><dt>${esc(x.clause)}</dt><dd>${x.quote ? `<q>${esc(x.quote)}</q><br>` : ''}${esc(x.year)} <b>${esc(x.ask)}</b></dd></div>`).join('');
    return page(`Renewal pack: ${k.vendor_name}`, `${phead(`Renewal pack · ${esc(k.plan_label)} · ${esc(k.from)} to ${esc(k.to)}`, head, `${S.covered_minutes} minutes of covered outage counted from ${esc(k.vendor_name)}'s own status records.${S.lost_usd ? ` ${money(S.lost_usd)} of those credits are past their claim window.` : ''}`)}
${open}
<section class="block"><div class="block-head"><h2>The year, ${unit} by ${unit}</h2><p>Each row is an ordinary check: open it for the incidents, the claim draft and a proof file that recomputes offline.</p></div>
<div class="tscroll"><table class="ev-t"><thead><tr><th>Period</th><th>Promise</th><th>Uptime</th><th class="num">Min counted</th><th class="num">Credit</th><th>Claim</th></tr></thead><tbody>${rows}</tbody></table></div></section>
<section class="block"><div class="block-head"><h2>What to raise at renewal</h2><p>Each point is a clause of ${esc(k.vendor_name)}'s own SLA${k.sla_url ? ` (<a href="${esc(k.sla_url)}" rel="noopener">the text</a>)` : ''}, next to what the year's records show.</p></div>
<dl class="facts">${pts}</dl></section>
<p class="fine">Made ${esc(k.made_at.slice(0, 16).replace('T', ' '))} UTC. <a href="/api/renewal/${esc(k.vendor)}?plan=${esc(k.plan)}${k.spend != null ? `&amp;spend=${esc(String(k.spend))}` : ''}">JSON</a> · print this page to keep it.</p>`, { active: 'check' });
  }

  // ---------- bring your own SLA (RPC providers)
  function byoForm(prefill = {}, err = null) {
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    const chosen = new Set([].concat(prefill.chains || ['ethereum']).flatMap((c) => String(c).split(',')));
    const provOpts = RPC_PROVIDERS.map((x) => `<option value="${esc(x.vendor)}"${prefill.provider === x.vendor ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
    const chainBoxes = Object.entries(CHAIN_NAMES).map(([k, v]) => `<label class="chk"><input type="checkbox" name="chains" value="${k}"${chosen.has(k) ? ' checked' : ''}> ${esc(v)}</label>`).join(' ');
    const read = err?.read;
    const readList = read ? `<ul class="fine">${read.threshold ? `<li>Uptime promise: ${esc(String(read.threshold.threshold_pct))}% (“${esc(read.threshold.threshold_quote)}”)</li>` : '<li>Uptime promise: not found</li>'}${(read.tiers || []).map((t) => `<li>Credit ${esc(String(t.credit_pct))}% for uptime from ${esc(String(t.from_pct))}% to below ${esc(String(t.below_pct))}%</li>`).join('')}</ul>` : '';
    return page('Bring your own SLA', `${phead('Bring your own SLA', 'Your RPC provider\'s SLA is in your order form. Paste it.', 'Alchemy, QuickNode and Infura publish no credit SLA: the terms are in each customer\'s own contract. Paste its service-level section, pick the chains you pay for, and MONEY OWED counts each chain\'s downtime from the provider\'s public status page against your terms.')}
${err ? `<section class="panel"><p><b>Not read.</b> ${esc(err.message)}</p>${readList}</section>` : ''}
<div class="split">
  <form method="post" action="/contract" class="panel form">
    <label><span>Provider</span><select name="provider" required>${provOpts}</select></label>
    <label><span>Billing period</span><input name="period" required value="${esc(prefill.period || '')}" placeholder="${lastMonth}" autocomplete="off"></label>
    <fieldset class="f-wide" style="border:0;padding:0;margin:0"><legend style="font-size:13px;font-weight:500;color:var(--ink-2)">Chains you pay for</legend><div class="chains">${chainBoxes}</div></fieldset>
    <label><span>What you paid that period (USD)</span><input name="spend" inputmode="decimal" value="${esc(prefill.spend || '')}" placeholder="5000" autocomplete="off"></label>
    <label class="f-wide"><span>The service-level section of your order form</span><textarea name="sla" rows="10" required placeholder="Uptime commitment, the credit table, how and when to claim">${esc(prefill.sla || '')}</textarea><em>Kept only with this check, so its proof file can be recomputed. Plain code reads it; every number is shown with the words it came from, and anything it cannot read for certain is refused, not guessed.</em></label>
    <button class="btn f-wide">Check</button>
  </form>
  <aside class="side">
    <h2 class="side-h">What it reads</h2>
    <ol class="steps">
      <li><b>The uptime promise</b>, for example “at least 99.9% each month”.</li>
      <li><b>The credit table</b>: each uptime band and its credit.</li>
      <li><b>The claim deadline and any cap</b>, when the text states them.</li>
      <li><b>Each chain's downtime</b> from the provider's public status page: only that chain's mainnet RPC counts.</li>
    </ol>
    <p class="fine">API: <code>POST /api/contract-check</code> with <code>provider</code>, <code>chains</code>, <code>period</code>, <code>spend</code> and <code>sla</code>.</p>
  </aside>
</div>`, { active: 'check' });
  }

  // days from today to the last day to claim, both read as calendar days in the vendor's billing time zone
  const daysFromNow = (r, day, now = new Date()) => {
    const today = new Date(+now + (r.period_utc_offset_hours || 0) * 3600000).toISOString().slice(0, 10);
    const n = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
    return n <= 0 ? 'which is today' : n === 1 ? 'tomorrow' : `${n} days from now`;
  };

  // ---------- one check
  // the proof file's fingerprint on Solana: when it was written, and how to check the file against it
  function stampHtml(id) {
    const st = db.getStamp?.(id);
    if (!st || !st.signature) return '';
    const net = st.cluster === 'mainnet-beta' ? 'Solana' : `Solana ${st.cluster}`;
    const sty = st.steady ? ` ${st.steady.verdict ? `Steady checked the stamp before it was sent: ${esc(st.steady.verdict)}${st.steady.reasons?.length ? ` (${esc(st.steady.reasons.join('; '))})` : ''}.` : 'Steady could not be reached, so the stamp was sent unchecked.'}` : '';
    return `<p class="fine">Proof fingerprint written to ${esc(net)} at ${dt(st.at)} UTC: <a href="${esc(st.url)}" rel="noopener">sha256 ${esc(st.proof_sha256.slice(0, 16))}…</a>. If the vendor later edits its status history, this shows what the records said when the check was made.${sty} Check the file against it: <code style="word-break:break-all">node bin/moneyowed.js verify moneyowed-proof-${esc(id)}.json --stamp ${esc(st.signature)}</code></p>`;
  }

  function checkPage(id) {
    const row = db.getCheck(id);
    if (!row) return null;
    const r = asOf(row.result);
    const job = jobs.get(id);
    const owed = r.services.filter((s) => s.credit_pct > 0);
    // one bill: dollars or one percentage; several services: each percentage names its own bill
    const coinAmt = r.paid_in && r.credit_coin_total ? `${fmtCoin(r.credit_coin_total, r.paid_in.symbol)}${r.credit_usd_total != null ? ` (about ${money(r.credit_usd_total)})` : ''}` : null;
    const amount = coinAmt ? esc(coinAmt) : r.credit_usd_total != null ? money(r.credit_usd_total)
      : owed.length === 1 ? `${owed[0].credit_pct}% of the ${esc(owed[0].service)} bill`
      : owed.map((s) => `${s.credit_pct}% of the ${esc(s.service)} bill`).join(' and ');
    const title = {
      OWED: `You can claim ${amount} from ${esc(r.vendor_name)}`,
      WINDOW_CLOSED: `${amount} ${owed.length > 1 && r.credit_usd_total == null ? 'were' : 'was'} owed. The last day to claim was ${longDay(lastOf(r))}.`,
      NOT_OWED: `${esc(r.vendor_name)} kept its promise for ${esc(r.period)}`,
      PERIOD_OPEN: `${esc(r.period)} is still running`,
    }[r.code];
    const lede = {
      OWED: r.deadline_later && new Date(r.deadline) < new Date()
        ? `Claim now. The SLA counts the window from when you become eligible but does not say when that is. Counting from when outage crossed the limit, the last day was ${longDay(lastOf(r))}. Counting from the end of the ${unit(r.period)}, it is <b>${longDay(r.last_day_later)}</b>, ${daysFromNow(r, r.last_day_later)}. The vendor pays only if you ask.`
        : `Last day to claim: <b>${longDay(lastOf(r))}</b>, ${daysFromNow(r, lastOf(r))} (${esc(r.deadline_rule)}; the window closes ${closesAt(r.deadline)}).${r.deadline_later ? ` The SLA does not say when eligibility starts; counted from the end of the ${unit(r.period)} it runs to ${longDay(r.last_day_later)}, so the earlier date is the safe one.` : ''} Worked out from ${esc(r.vendor_name)}'s own public status history against its SLA; the vendor decides the claim from its own monitoring, and pays only if you ask.`,
      WINDOW_CLOSED: `${esc(r.deadline_rule)}: the window closed ${closesAt(r.deadline_later || r.deadline)}${r.deadline_later ? ', on either reading of when eligibility starts' : ''}. Below is what a claim would have said, and the proof behind it.`,
      NOT_OWED: 'Counted outage stayed inside what the contract allows.',
      PERIOD_OPEN: 'Figures so far. The verdict is final when the period ends.',
    }[r.code];
    const actions = [
      ['OWED', 'PERIOD_OPEN'].includes(r.code) && owed.length ? `<a class="btn" href="/claim/${esc(id)}">Open the claim draft</a>` : '',
      `<a class="btn ghost" href="/check/${esc(id)}/proof.json" download="moneyowed-proof-${esc(id)}.json">Download proof file</a>`,
      `<a class="btn ghost" href="/check/${esc(id)}.json">JSON</a>`,
    ].join('');
    const svc = r.services.map((s) => {
      const counted = s.incidents.filter((i) => i.in_scope);
      const over = s.allowed_minutes > 0 ? Math.min(100, (s.covered_minutes / Math.max(s.allowed_minutes, s.covered_minutes)) * 100) : 0;
      const allowPos = s.covered_minutes > s.allowed_minutes ? (s.allowed_minutes / s.covered_minutes) * 100 : 100;
      return `<article class="panel svc">
  <div class="svc-head"><div><p class="k">${esc(s.service)}</p><p class="big mono">${pct(s.uptime_pct)}<span class="vs">against a ${pct(s.threshold_pct)} promise</span></p></div>
  <div class="owe"><p class="k">Credit</p><p class="big mono ${s.credit_pct > 0 ? 'red' : ''}">${s.credit_pct}%</p>${s.credit_coin != null ? `<p class="fine">${esc(fmtCoin(s.credit_coin, r.paid_in.symbol))} of ${esc(fmtCoin(s.fee_coin, r.paid_in.symbol))}${s.credit_usd != null ? `, about ${money(s.credit_usd)}` : ''}</p>` : s.credit_usd != null ? `<p class="fine">${money(s.credit_usd)} of ${money(s.fee)}</p>` : s.credit_pct > 0 ? '<p class="fine">add your bill for dollars</p>' : ''}</div></div>
  <div class="budget" role="img" aria-label="${s.covered_minutes} minutes counted, ${s.allowed_minutes} allowed"><i style="width:${over.toFixed(2)}%" class="${s.covered_minutes > s.allowed_minutes ? 'over' : ''}"></i><b style="left:${allowPos.toFixed(2)}%"></b></div>
  <p class="budget-l"><span><b>${s.covered_minutes}</b> min of covered outage counted</span><span>${s.allowed_minutes} min allowed${s.minutes_to_next_tier ? ` · ${s.minutes_to_next_tier} more would owe a credit` : ''}</span></p>
  ${s.config_note ? `<p class="fine">Configuration: ${esc(s.config_note)}</p>` : ''}${s.measure_note ? `<p class="fine">${esc(s.measure_note)}</p>` : ''}
  <details ${s.credit_pct > 0 ? 'open' : ''}><summary>Incidents in the period: ${counted.length} counted of ${s.incidents.length}</summary>
  <div class="tscroll"><table class="inc-t"><thead><tr><th></th><th>Start (UTC)</th><th>End</th><th class="num">Min</th><th>Incident</th><th>Why</th></tr></thead><tbody>
  ${s.incidents.map((i) => `<tr class="${i.in_scope ? 'in' : 'out'}"><td>${i.in_scope ? '<span class="dot" title="counted"></span>' : ''}</td><td class="mono">${dt(i.start)}</td><td class="mono">${dt(i.end)}</td><td class="num mono">${i.in_scope ? i.minutes : ''}</td><td>${i.url ? `<a href="${esc(i.url)}">${esc(i.name)}</a>` : esc(i.name)}</td><td class="why">${esc(i.reason)}${i.end && i.start && new Date(i.end) < new Date(i.start) ? ' <span class="fine">The vendor\'s own record gives an end time before the start; the times are shown as published.</span>' : ''}</td></tr>`).join('')}
  </tbody></table></div></details>
  <details><summary>The contract terms used</summary><blockquote>${esc(s.quotes.threshold)}</blockquote><blockquote>${esc(s.quotes.tiers)}</blockquote>${s.quotes.scope ? `<blockquote>${esc(s.quotes.scope)}</blockquote>` : ''}</details>
</article>`;
    }).join('');
    const ev = r.evidence;
    const verdictOf = (o) => (o.uptime_pct != null ? `${pct(o.uptime_pct)} ${o.compliant === true ? 'met' : o.compliant === false ? 'missed' : ''}` : 'no figure');
    const evHtml = job === 'buying' ? '<p class="panel pad">Buying SLA answers on Telegraph. This page refreshes by itself.</p><meta http-equiv="refresh" content="4">'
      : ev ? `<div class="tscroll"><table class="ev-t"><thead><tr><th>Asked</th><th>Answered by</th><th>Their answer</th><th>Same verdict?</th><th>Notes</th><th class="num">Paid</th><th class="num">Time</th><th>Answer hash</th></tr></thead><tbody>${ev.opinions.map((o) => o.skipped ? `<tr class="out"><td>${esc(o.label)}</td><td colspan="7">${esc(o.skipped)}</td></tr>`
        : o.error ? `<tr class="out"><td>${esc(o.label)}</td><td colspan="7">${esc(o.error)}</td></tr>`
          : `<tr><td>${esc(o.label)}${o.reused ? '<br><span class="fine">reused, under 1 h old</span>' : ''}</td><td>${esc(o.miner_name || '')}<br><span class="fine mono">${esc(o.miner_id || '')}</span></td><td class="mono">${verdictOf(o)}<br><span class="fine">${esc(o.period_label || '')}</span></td><td>${o.agrees === true ? '<span class="pill pill-open">yes</span>' : o.agrees === false ? '<span class="pill pill-red">no</span>' : '<span class="pill">?</span>'}</td><td class="why">${esc((o.notes || []).join('; '))}</td><td class="num mono">${money(o.cost_usd)}${paidOnHtml(o)}</td><td class="num mono">${(o.latency_ms / 1000).toFixed(1)} s</td><td class="mono">${esc((o.answer_sha256 || '').slice(0, 12))}</td></tr>`).join('')}</tbody></table></div>
<p class="fine">Question sent: <code>${esc(JSON.stringify(ev.question.params))}</code>. ${paidVia(ev.opinions)} The verdict above comes from the vendor's records and contract; bought answers are shown beside it, never instead of it.</p>`
        : job ? `<p class="panel pad">${esc(job)}</p>` : '<p class="fine">No Telegraph purchase for this check.</p>';
    const ct = r.contract_terms;
    const pi = r.paid_in;
    const pay = pi?.payment;
    const usdcHtml = pi?.symbol === 'USDC' ? `<section class="block"><div class="block-head"><h2>Paid in USDC</h2><p>The bill was ${esc(fmtCoin(pi.bill, 'USDC'))} for ${esc(pi.service)}, so the credit is in USDC too, counted at $1.${pay ? ' The bill was read from the chain, not typed:' : ''}</p></div>
${pay ? `<p class="mono" style="word-break:break-all">${esc(fmtCoin(pay.amount, 'USDC'))} on ${esc(pay.chain_name)} · from ${esc(pay.from)} to ${esc(pay.to)} · ${pay.block_time ? `${esc(String(pay.block_time).replace('T', ' ').slice(0, 16))} UTC · ` : ''}<a href="${esc(pay.url)}" rel="noopener" style="word-break:normal;white-space:nowrap">the transaction</a></p><p class="fine">The claim draft asks for the credit back in USDC to the wallet that paid.</p>` : ''}</section>` : '';
    const piHtml = !pi ? '' : pi.symbol === 'USDC' ? usdcHtml : `<section class="block"><div class="block-head"><h2>Paid in ${esc(pi.symbol)}</h2><p>The bill was ${esc(fmtCoin(pi.bill, pi.symbol))} for ${esc(pi.service)}, so the credit is in ${esc(pi.symbol)} too. Its dollar value at the time of this check was bought from Argus on Telegraph: the mid price on Strike's live order book.</p></div>
<p class="mono">${pi.price_usd ? `1 ${esc(pi.symbol)} = ${money(pi.price_usd)}${pi.best_bid && pi.best_ask ? ` (bid ${money(pi.best_bid)}, ask ${money(pi.best_ask)})` : ''} · as of ${esc(String(pi.as_of || '').replace('T', ' ').slice(0, 16))} UTC · miner ${esc(pi.miner_name || pi.miner_id || '')} · $${Number(pi.cost_usd || 0).toFixed(2)} · answer ${esc(String(pi.answer_sha256 || '').slice(0, 12))}…` : `No price this time (${esc(pi.error || 'no answer')}), so the credit is shown in ${esc(pi.symbol)} only.`}</p></section>`;
    const ctHtml = !ct ? '' : `<section class="block"><div class="block-head"><h2>Contract terms from Telegraph</h2><p>The claim clause from ${esc(r.vendor_name)}'s own SLA, sent to contract readers on Telegraph. An answer agrees when it gives the same claim window${ct.terms.where ? ' and the same place to send the claim' : ''}.</p></div>
<div class="tscroll"><table class="ev-t"><thead><tr><th>Asked</th><th>Answered by</th><th>Their first obligation</th><th>Same terms?</th><th>Notes</th><th class="num">Paid</th><th class="num">Time</th></tr></thead><tbody>${ct.opinions.map((o) => o.skipped ? `<tr class="out"><td>${esc(o.label)}</td><td colspan="6">${esc(o.skipped)}</td></tr>`
  : o.error ? `<tr class="out"><td>${esc(o.label)}</td><td colspan="6">${esc(o.error)}</td></tr>`
    : `<tr><td>${esc(o.label)}</td><td>${esc(o.miner_name || '')}<br><span class="fine mono">${esc(o.miner_id || '')}</span></td><td class="why">${esc(o.first_obligation || '')}</td><td>${o.agrees === true ? '<span class="pill pill-open">yes</span>' : o.agrees === false ? '<span class="pill pill-red">no</span>' : '<span class="pill">?</span>'}</td><td class="why">${esc((o.notes || []).join('; '))}</td><td class="num mono">${money(o.cost_usd)}${paidOnHtml(o)}</td><td class="num mono">${(o.latency_ms / 1000).toFixed(1)} s</td></tr>`).join('')}</tbody></table></div>
<p class="fine">What the clause says: claim within ${ct.terms.days ? `${ct.terms.days} days` : 'the window shown above'}${ct.terms.where ? `, sent to ${esc(ct.terms.where)}` : ''}. Intent CONTRACT_OBLIGATION_AUDIT_GENERAL. ${paidVia(ct.opinions || [])}</p></section>`;
    return page(`${r.vendor_name} ${r.period}`, `${phead(`${badge(r.code)} ${esc(r.plan_label)} · ${esc(r.period)} · ${dayOnly(r.period_start)} to ${dayOnly(new Date(+new Date(r.period_end) - 1))}${r.regions.length ? ` · ${esc(r.regions.join(', '))}` : ''}`, title, lede)}
<div class="actions">${actions}</div>
${r.spend_note ? `<p class="note">${esc(r.spend_note)}</p>` : ''}${(r.card.page_changed || []).length ? '<p class="note">The SLA page changed since its rule card was checked. Every quoted term is still on it word for word.</p>' : ''}
<div class="stack">${svc}</div>
<section class="block"><div class="block-head"><h2>Second opinions from Telegraph</h2><p>SLA answers bought from agents on Telegraph for this exact question, with what each one cost.</p></div>${evHtml}</section>
${piHtml}
${ctHtml}
<section class="block meta"><p class="fine">${r.card.byo ? `Contract: your own order form, pasted ${esc(r.card.checked_at)}. ${r.card.notes.map(esc).join(' ')} <a href="/check/${esc(id)}/proof.json">The proof file</a> carries the pasted text.` : `Contract: <a href="${esc(r.card.sla_url)}">${esc(r.card.sla_url)}</a>, rule card checked ${esc(r.card.checked_at)}. ${r.card.notes.map(esc).join(' ')}`}</p>
<p class="fine">Incident history collected ${dt(r.history.collected_at)} UTC · method ${esc(r.method_version)} · counting: ${r.mode === 'lower' ? 'major outages only' : 'partial and major outages'}. Recompute this result offline: <code>node bin/moneyowed.js verify moneyowed-proof-${esc(id)}.json</code></p>${stampHtml(id)}</section>`, { active: 'check' });
  }

  // Checks saved before counted stretches were recorded: work them out again from the same input, and use them
  // only for incidents whose counted minutes are unchanged, so the claim quotes times that add up to its minutes.
  function addCountedSpans(r) {
    const need = r.services.some((s) => s.incidents.some((i) => i.in_scope && !i.counted_spans));
    if (!need) return;
    try {
      const again = checkCredit({ vendor: r.vendor, plan: r.plan, period: r.period, regions: r.regions, mode: r.mode });
      const fresh = new Map(again.services.flatMap((s) => s.incidents.map((i) => [`${s.service}|${i.id}`, i])));
      for (const s of r.services) for (const i of s.incidents) {
        const f = fresh.get(`${s.service}|${i.id}`);
        if (i.in_scope && !i.counted_spans && f && f.in_scope && f.minutes === i.minutes) i.counted_spans = f.counted_spans;
      }
    } catch { /* the claim still renders with the incident times */ }
  }

  // ---------- claim
  function linkHtml(l) {
    if (!l) return '';
    const shown = l.open.replace(/^mailto:/, '');
    return `<p class="claim-link"><a href="${esc(l.open)}" rel="noopener">${esc(shown)}</a><br><span class="fine">${l.kind === 'email' ? 'Address' : 'Page'} ${esc(l.from)}${l.on_vendor_domain ? `, on ${esc(new URL(l.check).hostname.replace(/^www\./, ''))}` : ''}.</span></p>
    <p class="link-check ${l.label.tone}">${esc(l.label.text)}${l.asklens?.signal_hash ? ` <span class="fine mono">Telegraph answer ${esc(l.asklens.signal_hash.slice(0, 10))}…</span>` : ''}</p>`;
  }

  // how this check's answers were paid: USDC on Solana devnet or Base Sepolia (linked), Telegraph escrow (Sepolia), or a mix
  const paidVia = (rows) => {
    const chains = [...new Set(rows.filter((o) => o.paid_on).map((o) => o.paid_on.chain))];
    const esc_ = rows.filter((o) => !o.paid_on && !o.skipped && o.cost_usd > 0).length;
    const on = chains.join(' and ');
    if (chains.length && !esc_) return `Paid in test USDC on ${on} through Telegraph's own payment offer; each payment links its transaction.`;
    if (chains.length && esc_) return `Paid in test USDC: on ${on} where linked, otherwise through Telegraph escrow (Ethereum Sepolia).`;
    return 'Paid through Telegraph escrow on testnet (Ethereum Sepolia, test USDC).';
  };
  // an answer paid on Solana or Base links its transaction on that chain's explorer
  const paidOnHtml = (o) => (o.paid_on ? `<br><span class="fine">USDC on ${o.paid_on.tx_url ? `<a href="${esc(o.paid_on.tx_url)}" rel="noopener">${esc(o.paid_on.chain)}</a>` : esc(o.paid_on.chain)}</span>${o.paid_on.steady ? `<br><span class="fine" title="${esc(steadyLine(o.paid_on.steady))}${o.paid_on.steady.reasons?.length ? `: ${esc(o.paid_on.steady.reasons.join('; '))}` : ''}">${esc(steadyShort(o.paid_on.steady))}</span>` : ''}` : '');
  function claimPage(id, { human = true } = {}) {
    const row = db.getCheck(id);
    if (!row) return null;
    let d;
    addCountedSpans(row.result);
    try { d = draftClaim(row.result); } catch (e) { return page('No claim', `${phead('Claim', 'Nothing to claim', esc(e.message))}<p><a class="btn ghost" href="/check/${esc(id)}">Back to the check</a></p>`, { active: 'check' }); }
    const r = row.result;
    const c = db.getClaim(id);
    const status = c?.status || 'drafted';
    const mailto = `mailto:?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
    const steps = [['drafted', 'Drafted'], ['sent', 'Sent'], ['credited', 'Credited']];
    const at = status === 'refused' || status === 'declined' ? -1 : steps.findIndex(([k]) => k === status);
    return page('Claim draft', `${phead(`Claim · ${esc(r.vendor_name)} · ${esc(r.period)}`, `Ask ${esc(r.vendor_name)} for ${r.paid_in && r.credit_coin_total ? esc(fmtCoin(r.credit_coin_total, r.paid_in.symbol)) : r.credit_usd_total != null ? money(r.credit_usd_total) : 'your credit'}`, `Send it yourself. MONEY OWED never sends anything.${r.deadline ? (asOf(r).code === 'WINDOW_CLOSED' ? ` The last day to claim was <b>${longDay(r.last_day_later || r.last_day || lastDay(r.deadline))}</b>, so ${esc(r.vendor_name)} may refuse it now.` : ` Last day: <b>${longDay(r.last_day_later && new Date(r.deadline) < new Date() ? r.last_day_later : r.last_day || lastDay(r.deadline))}</b>.`) : ''}`)}
<div class="split claim-split">
  <div><div class="panel letter"><div class="letter-bar"><span class="fine">${esc(d.subject)}</span><button type="button" class="btn small ghost" data-copy="#claimtext">Copy</button></div><pre id="claimtext">${esc(d.body)}</pre></div></div>
  <aside class="side">
    <h2 class="side-h">Send to</h2><p>${esc(d.to)}</p>${linkHtml(claimLinkView(r.vendor, { refresh: human }))}
    <p><a class="btn" href="${esc(mailto)}">Open in my email</a></p>
    <h2 class="side-h">Track it</h2>
    <ol class="track">${steps.map(([k, label], i) => `<li class="${at >= i ? 'done' : ''}">${label}</li>`).join('')}${status === 'refused' ? '<li class="done red">Refused</li>' : ''}${status === 'declined' ? '<li class="done">Not claiming</li>' : ''}</ol>
    <form method="post" action="/claim/${esc(id)}/status" class="status-f">
      <button name="status" value="sent">I sent it</button><button name="status" value="credited">Vendor credited it</button><button name="status" value="refused">Vendor refused</button><button name="status" value="declined">I'm not claiming</button>
      <input name="note" placeholder="The vendor's reply (optional)">
    </form>
    <p class="fine"><a href="/check/${esc(id)}">← Back to the check and its proof</a></p>
  </aside>
</div>`, { active: 'check' });
  }

  // ---------- the 12-month record
  function recordPage() {
    const rec = loadRecord();
    if (!rec) return page('The record', phead('Record', 'The record is being built', 'It is rebuilt every hour from the archived incident history.'), { active: 'record' });
    const rows = rec.rows.filter((r) => r.owed).sort((a, b) => b.period.localeCompare(a.period) || a.vendor_name.localeCompare(b.vendor_name));
    const vendors = [...new Set(rows.map((r) => r.vendor_name))].sort();
    const openN = rows.filter((r) => r.deadline && new Date(r.deadline) > new Date()).length;
    return page('The record', `${phead('Record', 'Every broken uptime promise in the last 12 months', `Each row is a ${'month or quarter'} where a covered vendor's own incident history put it below its own written promise, so its customers were owed a credit. Rebuilt every hour.`)}
<div class="stats"><div><p class="big mono">${rec.rows.length}</p><p>vendor-periods checked</p></div><div><p class="big mono red">${rows.length}</p><p>owed a credit</p></div><div><p class="big mono">${openN}</p><p>still open to claim today</p></div><div><p class="big mono">${vendors.length}</p><p>vendors with a breach</p></div></div>
<div class="filter" data-filter="#rec"><button type="button" class="chip on" data-v="">All</button>${vendors.map((v) => `<button type="button" class="chip" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>
<div class="tscroll"><table class="rec-t" id="rec"><thead><tr><th>Period</th><th>Vendor</th><th>Covered service</th><th class="num">Uptime</th><th class="num">Promise</th><th class="num">Credit</th><th>Claim window</th><th></th></tr></thead><tbody>
${rows.map((r) => `<tr data-v="${esc(r.vendor_name)}"><td class="mono">${esc(r.period)}</td><td><b>${esc(r.vendor_name)}</b><br><span class="fine">${esc(planOnly(r.vendor_name, r.plan_label))}</span></td><td>${esc(r.service)}</td><td class="num mono">${pct(r.uptime_pct)}</td><td class="num mono">${pct(r.threshold_pct)}</td><td class="num mono red">${r.credit_pct}%</td><td>${windowCell(r.deadline, r.last_day)}</td><td><a class="go" href="/check?vendor=${esc(r.vendor)}&amp;period=${esc(r.period)}" aria-label="Check ${esc(r.vendor_name)} ${esc(r.period)}">Check →</a></td></tr>`).join('')}
</tbody></table></div>
<p class="fine">Built ${dt(rec.built_at)} UTC. Clouds are counted for regions ${Object.entries(DEFAULT_REGIONS).map(([k, v]) => `${k} ${v.join(' + ')}`).join('; ')}. Download: <a href="/record.csv">CSV</a> · <a href="/record.json">JSON</a></p>`, { active: 'record', description: 'Every SLA breach by GitHub, Atlassian, Vercel, AWS and other vendors in the last 12 months, from their own incident history.' });
  }

  // ---------- evidence
  // checks bought by agents over x402: each sale links its payment on chain and the check it paid for
  function salesSection() {
    const sales = db.allSales?.(500) || [];
    const rows = sales.slice(0, 20).map((x) => `<tr><td class="mono">${dt(x.at)}</td><td>${x.product === 'renewal' ? 'Renewal pack: ' : ''}${esc(x.vendor)} ${esc(x.period)}</td><td>${esc(x.network.startsWith('solana:') ? 'Solana' : 'Base')}</td><td class="mono">${esc(String(x.payer || '').slice(0, 10))}…</td><td class="mono">${money(x.amount_usd)}</td><td><a href="${esc(x.url)}" rel="noopener">payment</a> · ${x.product === 'renewal' ? `<a href="/renewal/${esc(x.vendor)}">pack</a>` : `<a href="/check/${esc(x.check_id)}">check</a>`}</td></tr>`).join('');
    return `<section class="block" id="sales"><div class="block-head"><h2>Agents buy checks here</h2><p>Any agent can buy a check with no account: <code>GET /x402/check?vendor=github&amp;period=2026-Q3&amp;spend=6000</code> answers with an x402 price, $0.05 in USDC on Base or Solana. It gets the full result, the proof file and its Solana stamp. A renewal pack, <code>GET /x402/renewal/bitbucket?spend=2000</code>, is $0.25: the vendor's last year, every period saved as a check with its own proof file and stamp. A request we cannot answer is refused before any price, and the payment is taken only once the result is ready.</p></div>
${sales.length ? `<p>${sales.length} sold, ${money(sales.reduce((t, x) => t + x.amount_usd, 0))} in total. <a href="/sales.json">Every sale</a></p><div class="tscroll"><table class="ev-t"><thead><tr><th>When (UTC)</th><th>Check</th><th>Paid on</th><th>Buyer</th><th>Price</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p><a href="/sales.json">Every sale</a> is listed here with its payment on chain.</p>'}</section>`;
  }

  function minerSection() {
    const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'miner', f), 'utf8')); } catch { return null; } };
    const reg = read('registration.json');
    if (!reg) return '';
    const acc = read('accuracy.json');
    const daily = loadAccuracy()?.runs[0];
    const yamlFile = path.join(ROOT, 'miner', 'moneyowed-sla.yaml');
    const yamlHash = fs.existsSync(yamlFile) ? crypto.createHash('sha256').update(fs.readFileSync(yamlFile)).digest('hex') : '';
    const st = db.minerStats();
    let ib = null; try { ib = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', 'telegraph', 'independent-buyers.json'), 'utf8')); } catch {}
    const tx = (h) => `<a class="mono" href="https://sepolia.etherscan.io/tx/${esc(h)}">${esc(h.slice(0, 10))}…</a>`;
    return `<section class="block" id="miner"><div class="block-head"><h2>Our SLA miner on Telegraph</h2><p>The same engine answers <b>${esc(reg.intent)}</b> for any Telegraph buyer, as miner <b class="mono">${esc(reg.telegraph_id || reg.miner_id)}</b>${reg.telegraph_id && reg.telegraph_id !== reg.miner_id ? ` (YAML id ${esc(reg.miner_id)}, the number Telegraph used until 3 Dec 2026)` : ''}. It is run by the MONEY OWED team, so when a check here buys its answer the row says so, and it never counts as an outside opinion.</p></div>
<dl class="facts"><div><dt>Registration</dt><dd>${esc(reg.registration_id)} on ${esc(reg.chain)} · ${tx(reg.register_tx)} · updated ${tx(reg.update_tx)}</dd></div>
<div><dt>Miner file</dt><dd><a href="/miner.yaml">miner.yaml</a> · sha256 <span class="mono">${esc(yamlHash.slice(0, 16))}…</span>, the hash stored on chain</dd></div>
<div><dt>Ask it directly</dt><dd><a class="mono" href="/miner/sla?service=GitHub&amp;period=2026-Q3&amp;detail=full">/miner/sla?service=GitHub&amp;period=2026-Q3&amp;detail=full</a></dd></div>
<div><dt>Calls served</dt><dd>${st.n || 0} (${st.ok || 0} answered)${st.last ? `, last ${esc(dt(st.last))} UTC` : ''}</dd></div>
${daily ? `<div><dt>Daily accuracy check</dt><dd>${daily.pass} of ${daily.total} answers match the hand count, last run ${esc(dt(daily.run_at))} UTC. <a href="/miner/accuracy.json">Every run, answer by answer</a></dd></div>\n` : ''}${ib ? `<div><dt>Paid by others</dt><dd>${ib.summary.from_other_wallets} paid asks from ${ib.summary.other_wallets} wallets that are not ours, out of ${ib.summary.asks_routed_to_miner} Telegraph routed here (${Object.entries(ib.summary.by_intent).map(([k, v]) => `${v} ${esc(k)}`).join(', ')}), counted from Telegraph's public records on ${esc(dayOnly(ib.summary.checked_at))}. <a href="https://github.com/Jennycruzy/moneyowed/blob/build/evidence/telegraph/independent-buyers.json">Every ask with its signal hash</a></dd></div>` : ''}</dl>
${acc ? `<h3 class="sub">Every SLA miner against hand-checked truth</h3><p class="body">${esc(acc.items)} vendor-months whose correct answer was worked out by hand before any miner was asked. Each miner got the same question, paid through Telegraph, under rules fixed in advance (sha256 <span class="mono">${esc(acc.protocol_sha256.slice(0, 12))}…</span>). Our miner uses the same counting rules as the hand check, so its row is not an independent test. "Answered" counts replies with an uptime figure or a verdict; several miners were paid for replies with neither. Run ${longDay(acc.run_at)}, ${money(acc.table.reduce((t, r) => t + r.spent, 0))} spent.</p>
<div class="tscroll"><table class="acc-t"><thead><tr><th>Miner</th><th class="num">Answered</th><th class="num">Verdict right</th><th class="num">Uptime within 0.01 pt</th><th class="num">Breaches caught</th></tr></thead><tbody>${acc.table.map((r) => `<tr class="${r.own ? 'own' : ''}"><td>${r.own ? `${esc(r.name)} <span class="fine mono">${esc(r.miner)} · ours</span>` : `Miner <span class="mono">${esc(r.miner)}</span>`}</td><td class="num mono">${r.answered}/${r.asked}</td><td class="num mono">${r.verdict_right}/${r.asked}</td><td class="num mono">${r.uptime_close}/${r.asked}</td><td class="num mono">${r.owed_caught}/${r.owed_total}</td></tr>`).join('')}</tbody></table></div>` : ''}
</section>`;
  }

  function evidencePage() {
    const paid = db.allPurchases(500).filter((p) => p.paid);
    return page('Evidence', `${phead('Evidence', 'How every number is checked', 'Nothing here asks you to trust us. Each step can be re-run from public data, and each check ships with a proof file that recomputes offline.')}
<div class="method">
  <div><p class="num-l mono">01</p><h3>The vendor's own records</h3><p>Each vendor's public incident history, read every hour and archived exactly as fetched, with its sha256.</p></div>
  <div><p class="num-l mono">02</p><h3>The vendor's own contract</h3><p>One rule card per plan. Every threshold, tier, cap and claim deadline sits next to the sentence it came from, re-checked against the live page every night.</p></div>
  <div><p class="num-l mono">03</p><h3>Only what the contract covers</h3><p>Time the vendor itself marked a covered service as down. Slowdowns and planned maintenance do not count, because the contracts say they do not.</p></div>
  <div><p class="num-l mono">04</p><h3>Plain code decides</h3><p>Minutes, uptime, tier, cap, deadline. A language model never sets a number. Bought answers are shown beside the result, never instead of it.</p></div>
</div>
<section class="block"><div class="block-head"><h2>Tested before it was trusted</h2><p>Vendor-periods drawn by a fixed seed, every incident read by hand against the contract before the engine ran.</p></div>
<div class="stats"><div><p class="big mono red">93.7%</p><p>First run. It failed our own 95% bar: degraded time was counted as down.</p></div><div><p class="big mono green">57 / 57</p><p>After the fix, on a fresh sample: verdict, credit tier and minutes all matched.</p></div><div><p class="big mono">${paid.length}</p><p>paid Telegraph answers on this server, ${money(paid.reduce((t, p) => t + p.cost_usd, 0))} in total, median ${median(paid.map((p) => p.latency_ms / 1000)).toFixed(1)} s. <a href="/purchases.json">All of them</a></p></div></div></section>
${minerSection()}
${salesSection()}
<section class="block" id="not-covered"><div class="block-head"><h2>Vendors not covered, and why</h2><p>A vendor is covered only with a written credit SLA and an incident history a program can read.</p></div>
<dl class="facts">${NOT_COVERED.map((n) => `<div><dt>${esc(n.name)}</dt><dd>${esc(n.reason)}</dd></div>`).join('')}</dl></section>`, { active: 'evidence' });
  }

  // ---------- sample invoice (labelled), for trying the browser extension
  const SAMPLE_FROM = { github: 'billing@github.com', jira: 'billing@atlassian.com', confluence: 'billing@atlassian.com', 'jira-service-management': 'billing@atlassian.com', bitbucket: 'billing@atlassian.com', vercel: 'billing@vercel.com', digitalocean: 'billing@digitalocean.com', twilio: 'billing@twilio.com', linode: 'billing@linode.com', mailgun: 'billing@mailgun.com', sanity: 'billing@sanity.io', prisma: 'billing@prisma.io', mapbox: 'billing@mapbox.com', buildkite: 'billing@buildkite.com' };
  function sampleInvoice() {
    const rec = loadRecord();
    const firstPlan = Object.fromEntries(listCards().map((c) => [c.vendor, c.plans[0].plan]));
    const rows = (rec?.rows || []).filter((r) => r.owed && SAMPLE_FROM[r.vendor] && !r.period.includes('Q') && r.plan === firstPlan[r.vendor]);
    const open = rows.filter((r) => r.deadline && new Date(r.deadline) > new Date());
    const r = (open.length ? open : rows).sort((a, b) => (a.period < b.period ? 1 : -1))[0];
    if (!r) return page('Sample invoice', phead('Sample', 'No sample available right now'));
    const [y, mo] = r.period.split('-').map(Number);
    const monthName = new Date(Date.UTC(y, mo - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
    return page('Sample invoice email', `${phead('MONEY OWED SAMPLE · not a real invoice', 'Try the browser extension here', 'Install the extension, then click its icon on this page. It reads this text the same way it reads an open invoice email in Gmail.')}
<p class="actions"><a class="btn" href="/extension.zip">Download the extension</a><span class="fine">Unzip, open chrome://extensions, turn on Developer mode, Load unpacked.</span></p>
<div class="panel invoice" data-from="${esc(SAMPLE_FROM[r.vendor])}">
<p class="fine">From: ${esc(r.vendor_name)} billing &lt;${esc(SAMPLE_FROM[r.vendor])}&gt; (sample)</p>
<h2>${esc(r.vendor_name)} invoice for ${monthName} ${y}</h2>
<p>${esc(r.plan_label)} subscription, ${monthName} 1 to end of month, ${y}.</p>
<p class="inv-total">Total due: $2,000.00</p>
<p class="fine">MONEY OWED SAMPLE.</p></div>`, { active: '' });
  }

  // ---------- /miners: ask any Part 2 miner in the browser; the form posts to the same endpoint Telegraph calls
  function minersPage(q = {}) {
    const cur = MINERS.find((m) => String(m.id) === String(q.m)) || MINERS[0], asked = String(q.question || '').slice(0, 4000);
    return page('Ask the miners', `${phead('<span class="pill">On Telegraph</span>', 'Ask one of thirty-five miners', 'Each one answers a single kind of question from a public source, by rules in code. Pick a miner, start from an example or type your own question, and read the answer a Telegraph buyer gets. No key and no wallet. Each one is asked every ten minutes: <a href="/checks">the check log</a>.')}
<div class="mlab">
  <nav class="mlist" aria-label="Miners">${MINERS.map((m) => `<a href="/miners?m=${m.id}" data-id="${m.id}"${m === cur ? ' aria-current="true"' : ''}><span class="mono">${m.id}</span><span>${esc(m.name)}</span></a>`).join('')}</nav>
  <label class="mpick"><span>Miner</span><select id="m-pick">${MINERS.map((m) => `<option value="${m.id}"${m === cur ? ' selected' : ''}>${m.id} · ${esc(m.name)}</option>`).join('')}</select></label>
  <section class="panel mask">
    <p class="mono fine" id="m-id">Telegraph miner ${cur.id} · ${esc(cur.intent)}</p>
    <h2 id="m-name">${esc(cur.name)}</h2>
    <p class="what" id="m-what">${esc(cur.what)}</p>
    <p class="fine" id="m-src">Reads: ${esc(cur.source)}.</p>
    <p class="mchips" id="m-ex">${cur.examples.map(([l, x]) => `<a href="/miners?m=${cur.id}&amp;question=${encodeURIComponent(x)}" data-q="${esc(x)}">${esc(l)}</a>`).join('')}</p>
    <form class="mform" id="m-form" method="get" action="/miner/${esc(cur.path)}" data-id="${cur.id}">
      <label class="sr" for="m-q">Your question</label>
      <textarea id="m-q" name="question" rows="3" required placeholder="Type a question, or pick one above">${esc(asked)}</textarea>
      <p class="row"><button class="btn" type="submit" id="m-go">Ask the miner</button><span class="fine" id="m-hint">Answers come from the live server Telegraph calls.</span></p>
    </form>
    <div class="mout" id="m-out" aria-live="polite" hidden>
      <p class="row"><span class="pill" id="m-status"></span><span class="fine mono" id="m-time"></span></p>
      <p class="lead" id="m-lead"></p>
      <p class="rest" id="m-rest"></p>
      <details><summary>The full JSON</summary><pre class="code" id="m-json"></pre></details>
      <p class="fine">The same request from a terminal:</p>
      <pre class="code" id="m-curl"></pre>
    </div>
  </section>
</div>
<section class="block"><div class="block-head"><h2>Scored in public, every three hours</h2><p>Telegraph's node sends each miner new questions in every round and scores the answers. Nothing on this page is prepared in advance: it calls the endpoints the node calls.</p></div>
<dl class="facts">
<div><dt>Scores</dt><dd>Every round of every miner is public on Telegraph's node, for example <a href="https://devnode.telegraphprotocol.com/scores?miner=moneyowed-supplier-links&amp;intent=PURCHASE_ORDER_VERIFY_GENERAL&amp;limit=100">supplier links</a>. Swap in any miner's name and intent from the list above.</dd></div>
<div><dt>Guide</dt><dd><a href="https://github.com/Jennycruzy/moneyowed/blob/build/docs/part-2-miners.md">One incident through the miners</a>, with inputs, sources, limits and how to run them yourself.</dd></div>
<div><dt>Registrations</dt><dd>Each miner's yaml and its registration transaction are in <a href="https://github.com/Jennycruzy/moneyowed/tree/build/miner">the repo</a>.</dd></div>
<div><dt>How they decide</dt><dd>Fixed rules in code read the source and work out every figure. No language model writes an answer.</dd></div>
</dl></section>
<script type="application/json" id="m-data">${JSON.stringify(MINERS).replace(/</g, '\\u003c')}</script>
<script type="module" src="${asset('miners.js')}"></script>`, { active: 'miners', description: 'Ask any of the thirty-five MONEY OWED miners on Telegraph a question in your browser: supplier links, SLA terms, sanctions, payment fraud, crypto transfers, deliveries and more.' });
  }

  const notFound = () => page('Not found', `${phead('404', 'Nothing here', 'The page may have moved.')}<p class="actions"><a class="btn" href="/check">Check what you're owed</a><a class="btn ghost" href="/">Home</a></p>`);
  const errorPage = (code, message) => page('Cannot check', `${phead(badge(code), esc(message))}<p class="actions"><a class="btn" href="/check">Try again</a></p>`, { active: 'check' });

  // ---------- cloud bill: read in the browser, only the totals per service are sent
  function billPage() {
    return page('Check your cloud bill', `${phead('Your bill', 'Drop in your cloud bill', 'An AWS Cost and Usage Report, a Google Cloud billing export or an Azure cost details export, as CSV. It is read in this browser and never uploaded: only the total per covered service and month is sent to the check, so the credit is worked out on what you actually paid, in the regions you actually use.')}
<section class="panel pad bill-in">
  <p><label class="btn" for="billfile">Choose a bill CSV</label> <input type="file" id="billfile" accept=".csv,text/csv" hidden> <span class="fine" id="billname">No file chosen</span></p>
  <p class="fine">No bill to hand? Try a sample: <a href="/static/bills/gcp-billing-export.csv" data-sample>Google Cloud, Aug-Sep 2026</a> · <a href="/static/bills/aws-cur.csv" data-sample>AWS, Oct 2026</a> · <a href="/static/bills/azure-cost-details.csv" data-sample>Azure, Oct 2026</a></p>
</section>
<section class="block" id="billout" aria-live="polite"></section>
<p class="fine">From a terminal, the same thing: <code>moneyowed bill export.csv</code>. Services the vendor gives no uptime credit for are listed with their amount, so nothing in the bill is dropped silently.</p>
<script type="module" src="${asset('billpage.js')}"></script>`, { active: 'check', description: 'Check a cloud bill export for SLA credits owed. The file is read in your browser and never uploaded.' });
  }

  // The check log: what the ten-minute checks of every miner show, misses included.
  function checksPage(s) {
    const when = (x) => (x ? `${x.slice(0, 10)} ${x.slice(11, 16)} UTC` : ''), misses = s.units.flatMap((u) => u.misses.map((m) => ({ ...m, u }))).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40);
    if (!s.runs) return page('Check log', `${phead('<span class="pill">On Telegraph</span>', 'Check log', 'Every ten minutes each miner is asked one question through the address registered on Telegraph. The first run has not been recorded on this server.')}`);
    return page('Check log', `${phead('<span class="pill">On Telegraph</span>', 'Every miner, asked every ten minutes', `One question to each of the ${s.units.length} miners, through the address registered on Telegraph, with the status and the time kept. This is the record from ${esc(when(s.from))} to ${esc(when(s.to))}, read from the log each time the page loads.`)}
<section class="block"><div class="stats"><div><p class="big mono">${s.answered.toLocaleString('en-US')} / ${s.checks.toLocaleString('en-US')}</p><p>checks answered (${s.answered_pct}%)</p></div><div><p class="big mono">${s.runs.toLocaleString('en-US')}</p><p>runs, one every ten minutes</p></div><div><p class="big mono">${s.runs_with_a_miss}</p><p>runs in which any miner missed</p></div></div>
<div class="tscroll"><table class="ev-t"><thead><tr><th>Miner</th><th>Endpoint</th><th class="num">Checks</th><th class="num">Answered</th><th class="num">Share</th><th class="num">Usual time</th><th class="num">Slowest</th></tr></thead><tbody>
${s.units.map((u) => `<tr><td><a href="/miners?m=${u.id}"><span class="mono">${u.id}</span> ${esc(u.name)}</a></td><td class="mono">${esc(u.endpoint)}</td><td class="num mono">${u.checks}</td><td class="num mono">${u.answered}</td><td class="num mono">${u.answered_pct ?? ''}${u.answered_pct == null ? '' : '%'}</td><td class="num mono">${u.median_ms ?? ''}${u.median_ms == null ? '' : ' ms'}</td><td class="num mono">${u.slowest_ms ?? ''}${u.slowest_ms == null ? '' : ' ms'}</td></tr>`).join('\n')}
</tbody></table></div></section>
<section class="block"><div class="block-head"><h2>Every miss</h2><p>${misses.length ? 'Newest first, with the status the check received.' : 'None in this record.'}</p></div>${misses.length ? `<div class="tscroll"><table class="ev-t"><thead><tr><th>When</th><th>Miner</th><th class="num">Status</th><th class="num">After</th></tr></thead><tbody>${misses.map((m) => `<tr><td class="mono">${esc(when(m.at))}</td><td><span class="mono">${m.u.id}</span> ${esc(m.u.name)}</td><td class="num mono">${esc(String(m.status))}</td><td class="num mono">${m.ms} ms</td></tr>`).join('')}</tbody></table></div>` : ''}
<p class="fine">${esc(s.method)} The same figures as JSON: <a href="/checks.json">/checks.json</a>. The script is <a href="https://github.com/Jennycruzy/moneyowed/blob/build/scripts/unit-check.mjs">scripts/unit-check.mjs</a>; run it against this site and it asks the same questions.</p></section>`);
  }
  return { checkForm, byoForm, renewalForm, renewalPage, pricingPage, checkPage, claimPage, recordPage, evidencePage, sampleInvoice, notFound, errorPage, billPage, minersPage, checksPage };
}
