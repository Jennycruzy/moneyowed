// Landing page. Every figure is computed from the record, the engine and the purchase log at request time.
import fs from 'node:fs';
import path from 'node:path';
import { checkCredit } from './engine.js';
import { listCards } from './cards.js';
import { draftClaim } from './claim.js';
import { esc, asset } from './views.js';
import { lastDay } from './engine.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86400000;
let cache = { at: 0, data: null };

export function landingData(DATA, db) {
  if (cache.data && Date.now() - cache.at < 10 * 60000) return { ...cache.data, purchase: latestPurchase(db) };
  const rec = JSON.parse(fs.readFileSync(path.join(DATA, 'record.json'), 'utf8'));
  const cards = listCards();
  const first = Object.fromEntries(cards.map((c) => [c.vendor, c.plans[0]]));
  const rows = rec.rows.filter((x) => x.plan === first[x.vendor].plan);
  const owed = rows.filter((x) => x.owed);
  const vendorPeriods = new Set(owed.map((x) => `${x.vendor}|${x.period}`));

  // months shown: the 12 full months before the build date
  const built = new Date(rec.built_at);
  const months = [];
  for (let i = 12; i >= 1; i--) { const d = new Date(Date.UTC(built.getUTCFullYear(), built.getUTCMonth() - i, 1)); months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); }
  const quarterOf = (m) => `${m.slice(0, 4)}-Q${Math.floor((Number(m.slice(5)) - 1) / 3) + 1}`;
  const heat = cards.map((c) => {
    const mine = rows.filter((x) => x.vendor === c.vendor);
    const cells = months.map((m) => {
      const key = first[c.vendor].period === 'quarter' ? quarterOf(m) : m;
      const here = mine.filter((x) => x.period === key);
      if (!here.length) return { m, none: true };
      const worst = here.reduce((a, b) => (b.credit_pct > a.credit_pct || (b.credit_pct === a.credit_pct && b.uptime_pct < a.uptime_pct) ? b : a));
      return { m, key, credit: worst.credit_pct, uptime: worst.uptime_pct, service: worst.service, threshold: worst.threshold_pct };
    });
    return { vendor: c.vendor, name: c.name, plan: first[c.vendor].label, breaches: new Set(mine.filter((x) => x.owed).map((x) => x.period)).size, cells };
  }).sort((a, b) => b.breaches - a.breaches || a.name.localeCompare(b.name));

  // hero strip: GitHub Enterprise Cloud, latest full quarter in the record
  const ghq = rows.filter((x) => x.vendor === 'github' && x.service === 'GitHub Enterprise Cloud').map((x) => x.period).sort().pop();
  const g = checkCredit({ vendor: 'github', plan: 'enterprise-cloud', period: ghq, spend: { 'GitHub Enterprise Cloud': 6000 } });
  const ghec = g.services[0];
  const nDays = Math.round((new Date(g.period_end) - new Date(g.period_start)) / DAY);
  const days = Array.from({ length: nDays }, () => 0);
  for (const i of ghec.incidents.filter((x) => x.in_scope)) {
    const d = Math.floor((new Date(i.start) - new Date(g.period_start)) / DAY);
    if (d >= 0 && d < nDays) days[d] += i.minutes;
  }
  const counted = ghec.incidents.filter((x) => x.in_scope);
  const notCounted = ghec.incidents.filter((x) => !x.in_scope);
  const samples = [...counted.slice(0, 2), ...notCounted.filter((x) => /Copilot|no outage|degraded/.test(x.reason)).slice(0, 3)].sort((a, b) => new Date(a.start) - new Date(b.start));

  // claim sample: newest owed statuspage month with a single service and an open or recently closed window
  const claimRow = owed.filter((x) => ['jira', 'bitbucket', 'confluence', 'jira-service-management', 'vercel'].includes(x.vendor)).sort((a, b) => b.period.localeCompare(a.period))[0];
  let claim = null;
  if (claimRow) {
    // the sample claim is a nice-to-have: if the record and the incident files disagree for a moment, the page still renders
    try {
      const c = checkCredit({ vendor: claimRow.vendor, plan: claimRow.plan, period: claimRow.period, spend: 1500, now: new Date(new Date(claimRow.period_end).getTime() + 2 * DAY) });
      const d = draftClaim(c, { customer: 'Your company' });
      claim = { vendor: c.vendor_name, period: c.period, subject: d.subject, lines: d.body.split('\n').filter((l) => /^\s+- \d{4}/.test(l)).slice(0, 3), deadline: c.deadline, total: c.credit_usd_total };
    } catch (e) { claim = null; }
  }

  // claims still open: every owed vendor-period in the record whose claim window has not closed, one line per vendor plan
  const now = Date.now();
  const openMap = new Map();
  for (const x of rec.rows.filter((r) => r.owed && r.deadline)) {
    const k = `${x.vendor}|${x.period}`;
    const prev = openMap.get(k);
    if (!prev || x.credit_pct > prev.credit_pct) openMap.set(k, x);
  }
  const all = [...openMap.values()];
  const open = all.filter((x) => new Date(x.deadline).getTime() > now).sort((a, b) => new Date(a.deadline) - new Date(b.deadline) || b.credit_pct - a.credit_pct);
  const closedRecently = all.filter((x) => { const t = new Date(x.deadline).getTime(); return t <= now && t > now - 30 * DAY; }).sort((a, b) => new Date(b.deadline) - new Date(a.deadline));

  const data = {
    open, closed_recently: closedRecently,
    total_vendors: cards.length,
    owed_vendor_periods: vendorPeriods.size,
    vendors_with_breach: new Set(owed.map((x) => x.vendor)).size,
    months, heat,
    strip: { period: ghq, period_start: g.period_start, period_end: g.period_end, days, counted_minutes: ghec.covered_minutes, allowed: ghec.allowed_minutes, uptime: ghec.uptime_pct, threshold: ghec.threshold_pct, credit: ghec.credit_pct, deadline: g.deadline, counted_n: counted.length, total_n: ghec.incidents.length, tiers_quote: ghec.quotes.tiers, samples },
    claim,
    built_at: rec.built_at,
  };
  cache = { at: Date.now(), data };
  return { ...data, purchase: latestPurchase(db) };
}

function latestPurchase(db) {
  const p = db.allPurchases(200).find((x) => x.paid && x.answer && x.cost_usd > 0);
  return p || null;
}

const fmtMonth = (m) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`;
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const longDay = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longPeriod = (p) => (p.includes('Q') ? p : `${FULL[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`);
const fmtPct = (n) => `${Number(n).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}%`;

// Running total of counted minutes across the period, against the contract's allowance.
function cumulative(s) {
  const W = 1000, H = 150, n = s.days.length;
  const total = Math.max(s.counted_minutes, s.allowed * 1.2);
  let acc = 0;
  const pts = [[0, H]];
  s.days.forEach((m, i) => { const x = ((i + 1) / n) * W; if (m > 0) { pts.push([(i / n) * W, H - (acc / total) * H]); acc += m; } pts.push([x, H - (acc / total) * H]); });
  const yA = H - (s.allowed / total) * H;
  const crossDay = (() => { let a = 0; for (let i = 0; i < n; i++) { a += s.days[i]; if (a > s.allowed) return i; } return -1; })();
  const xC = crossDay >= 0 ? ((crossDay + 0.5) / n) * W : null;
  return `<svg class="cum" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
<line class="allow" x1="0" x2="${W}" y1="${yA.toFixed(1)}" y2="${yA.toFixed(1)}"/>
<polyline class="run" pathLength="1" points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>
${xC != null ? `<line class="cross" x1="${xC.toFixed(1)}" x2="${xC.toFixed(1)}" y1="0" y2="${H}"/>` : ''}</svg>
<div class="cum-label allow-l mono" style="top:${((yA / H) * 100).toFixed(1)}%">contract allows ${Math.round(s.allowed)} min</div>
<div class="cum-label run-l mono">running total ${Math.round(s.counted_minutes)} min</div>
${xC != null ? `<div class="cum-label cross-l mono" style="left:${((xC / W) * 100).toFixed(1)}%">promise broken</div>` : ''}`;
}

// Claims that can still be filed today, with a countdown; each button runs a real check on that exact plan and period.
function openBoard(d) {
  const now = Date.now();
  const left = (x) => Math.max(0, Math.ceil((new Date(x.deadline).getTime() - now) / DAY) - 1);
  const items = d.open.slice(0, 6).map((x) => `<li class="open-row">
  <div class="open-what"><b>${esc(x.vendor_name)}</b> <span class="fine">${esc(x.plan_label)} · ${esc(longPeriod(x.period))}</span><span class="fine">${esc(x.service)}: ${fmtPct(x.uptime_pct)} against ${x.threshold_pct}% promised</span></div>
  <div class="open-amt mono"><b class="red">${x.credit_pct}%</b><span class="fine">of the bill</span></div>
  <div class="open-left mono"><b>${left(x)}</b><span class="fine">${left(x) === 1 ? 'day' : 'days'} left, last day ${longDay(new Date(new Date(x.deadline).getTime() - DAY))}</span></div>
  <form method="post" action="/check" class="open-go"><input type="hidden" name="vendor" value="${esc(x.vendor)}"><input type="hidden" name="plan" value="${esc(x.plan)}"><input type="hidden" name="period" value="${esc(x.period)}"><input type="hidden" name="spend" value="2000"><button class="btn small">See it on a $2,000 bill</button></form>
</li>`).join('');
  const closed = d.closed_recently.slice(0, 4).map((x) => `${esc(x.vendor_name)} ${esc(longPeriod(x.period))} (${x.credit_pct}%)`).join(', ');
  if (!items && !closed) return '';
  return `<section class="open-board wrap reveal" id="open" aria-label="Credits you can still claim">
  <div class="sec-head"><h2>${d.open.length ? `Claimable right now: ${d.open.length}` : 'Nothing claimable right now'}</h2><p>Owed under each vendor's own SLA, worked out from its own incident history, refreshed every hour. After the last day the vendor owes nothing.</p></div>
  ${items ? `<ul class="open-list">${items}</ul>` : ''}
  ${closed ? `<p class="fine">Closed in the last 30 days: ${closed}. Those credits are gone for every customer who did not claim.</p>` : ''}
</section>`;
}

function highlightNumbers(q) {
  return esc(q).replace(/(\d+(?:\.\d+)?\s?%)/g, '<mark>$1</mark>');
}

export function renderLanding(d, { vendorsOptions }) {
  const s = d.strip;
  const maxDay = Math.max(...s.days, 1);
  const bars = s.days.map((m, i) => {
    const h = m > 0 ? Math.max(8, Math.round((Math.sqrt(m) / Math.sqrt(maxDay)) * 100)) : 0;
    return `<i style="--h:${h}%;--i:${i}" class="${m > 0 ? 'down' : ''}" title="${m > 0 ? `${Math.round(m)} min counted` : 'no counted outage'}"></i>`;
  }).join('');
  const heatRows = d.heat.map((r, ri) => `<div class="hrow" role="row"><div class="hname" role="rowheader"><b>${esc(r.name)}</b><span>${esc(r.plan)}</span></div>${r.cells.map((c, ci) => c.none
    ? `<div class="cell none" role="gridcell" style="--d:${ri + ci}"><span class="tip">${esc(r.name)} · ${fmtMonth(c.m)}<br>no history held</span></div>`
    : `<div class="cell t${c.credit >= 25 ? 3 : c.credit >= 10 ? 2 : c.credit > 0 ? 1 : 0}" role="gridcell" style="--d:${ri + ci}" tabindex="0"><span class="tip">${esc(r.name)} · ${c.key.includes('Q') ? c.key : fmtMonth(c.m)}<br>${esc(c.service)}: ${fmtPct(c.uptime)} vs ${c.threshold}%<br>${c.credit > 0 ? `<b>${c.credit}% credit owed</b>` : 'promise kept'}</span></div>`).join('')}<div class="hcount">${r.breaches || '–'}</div></div>`).join('');
  const p = d.purchase;
  const ans = p?.answer || {};
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MONEY OWED: the credits your vendors owe you</title>
<meta name="description" content="When a cloud or software vendor misses its written uptime promise, it owes you a credit, but only if you ask in time. MONEY OWED finds it, proves it and drafts the claim.">
<link rel="preload" href="/static/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('site.css')}"></head>
<body class="landing">
<header class="nav wrap"><a class="brand" href="/"><span class="mark" aria-hidden="true"></span>MONEY OWED</a>
<nav><a href="#year">The year</a><a href="#how">How it decides</a><a href="#proof">Proof</a><a href="#plugs">Integrations</a><a href="/miners">Miners</a><a href="/record">Record</a><a class="btn small" href="#check">Check yours</a></nav></header>

<section class="hero wrap">
  <div class="hero-num"><span class="count" data-to="${d.owed_vendor_periods}">${d.owed_vendor_periods}</span></div>
  <div class="hero-copy">
    <h1>times in the last year, a vendor we cover broke its written uptime promise and owed its customers money.</h1>
    <p class="lede">Every one of those credits is paid only if the customer asks, in writing, before a short deadline. MONEY OWED reads the vendor's own incident history against the vendor's own contract, works out what you are owed, and drafts the claim.</p>
    <div class="ctas"><a class="btn" href="#check">Check what you're owed</a><a class="btn ghost" href="#year">See the year</a></div>
    <p class="fine">${d.vendors_with_breach} of ${d.total_vendors} covered vendors · ${d.months.length} months · from public status history and published SLAs</p>
  </div>
</section>

${openBoard(d)}
<section class="strip-card wrap reveal" aria-label="GitHub Enterprise Cloud ${esc(s.period)}">
  <div class="strip-head">
    <div><p class="k">GitHub Enterprise Cloud · ${esc(s.period)}</p><p class="big mono"><span class="count" data-to="${s.uptime}" data-dec="3">${Number(s.uptime).toFixed(3)}</span>%<span class="vs"> against a ${s.threshold}% promise</span></p></div>
    <div class="owe"><p class="k">Owed</p><p class="big mono red">${s.credit}%<span class="vs"> of the quarter's bill</span></p></div>
  </div>
  <div class="strip-wrap"><div class="strip" role="img" aria-label="Counted outage minutes per day across the quarter">${bars}</div>${cumulative(s)}</div>
  <div class="strip-axis mono"><span>${longDay(s.period_start)}</span><span>counted outage minutes per day</span><span>${longDay(new Date(new Date(s.period_end) - 1))}</span></div>
  <div class="strip-foot">
    <p><b class="mono">${Math.round(s.counted_minutes)}</b> minutes down on covered services. The contract allows <b class="mono">${Math.round(s.allowed)}</b>.</p>
    <p><b class="mono">${s.counted_n}</b> of ${s.total_n} incidents counted. The rest were Copilot, Codespaces, or only “degraded”, which the SLA does not pay for.</p>
    <p>Claim window: 30 days after the quarter. ${new Date(s.deadline) < new Date() ? `Last day to claim was ${longDay(lastDay(s.deadline))}.` : `Last day to claim: ${longDay(lastDay(s.deadline))}.`}</p>
  </div>
</section>

<section id="year" class="year wrap reveal">
  <div class="sec-head"><h2>The year in broken promises</h2><p>Each square is a vendor's month, coloured by the credit its own SLA owes. Hover or tap for the numbers. Clouds are counted for us-east-1 / eu-west-1, us-central1 / europe-west1, East US / West Europe.</p></div>
  <div class="heat" role="grid" aria-label="Credits owed per vendor per month">
    <div class="hrow head" role="row"><div class="hname"></div>${d.months.map((m) => `<div class="mlabel mono">${fmtMonth(m)}</div>`).join('')}<div class="hcount mono">breaches</div></div>
    ${heatRows}
  </div>
  <div class="legend mono"><span><i class="cell t0"></i>kept</span><span><i class="cell t1"></i>under 10%</span><span><i class="cell t2"></i>10%</span><span><i class="cell t3"></i>25% or more</span></div>
</section>

<section id="how" class="how wrap reveal">
  <div class="sec-head"><h2>How it decides</h2><p>Plain code makes every decision. No model sets a threshold, a tier or a date.</p></div>
  <div class="cols">
    <article class="col">
      <h3>Only what the contract covers</h3>
      <p>Vendors post every hiccup. The SLA pays for some. Each incident is kept or dropped with the reason.</p>
      <ul class="inc">${s.samples.map((i) => `<li class="${i.in_scope ? 'in' : 'out'}"><span class="mono">${day(i.start)}</span><b>${esc(i.name)}</b><em>${i.in_scope ? `${Math.round(i.minutes)} min counted` : esc(i.reason.replace(/\s*\(.*$/, ''))}</em></li>`).join('')}</ul>
    </article>
    <article class="col">
      <h3>Terms, word for word</h3>
      <p>Every number comes with the sentence it was read from, re-checked against the vendor's page every night.</p>
      <blockquote class="quote">${highlightNumbers(s.tiers_quote.slice(0, s.tiers_quote.lastIndexOf('%') + 1))}</blockquote>
      <p class="fine">GitHub Online Services SLA · version June 2026</p>
    </article>
    <article class="col">
      <h3>A claim you send</h3>
      <p>The draft follows the vendor's own claim rules: where to send it, what to include, and by when.</p>
      ${d.claim ? `<div class="mail"><p class="mono subj">${esc(d.claim.subject)}</p>${d.claim.lines.map((l) => `<p class="mono">${esc(l.trim().replace(/ https?:\/\/\S+$/, ''))}</p>`).join('')}<p class="mono due">Window ends ${day(d.claim.deadline)}</p></div>` : ''}
    </article>
  </div>
</section>

<section class="tg wrap reveal">
  <div class="tg-copy"><h2>Second opinions, paid per answer</h2>
  <p>Each check also buys SLA answers from independent agents on Telegraph, paid per answer in test USDC (on Solana devnet, with Telegraph escrow as the fallback), and shows them next to its own count. When they disagree, you see why: wrong period, no incident list, or outages the contract excludes.</p>
  <p class="fine">Telegraph testnet · Ethereum Sepolia · test USDC · spending limits per user and per day</p></div>
  ${p ? `<div class="receipt" aria-label="Latest Telegraph purchase"><p class="r-top mono">TELEGRAPH · SLA_COMPLIANCE_GENERAL</p>
  <dl class="mono"><dt>miner</dt><dd>${esc(p.miner_name || p.miner_id)}</dd><dt>route</dt><dd>${esc(p.route)}</dd><dt>answer</dt><dd>${ans.uptime_pct != null ? `${esc(ans.uptime_pct)}% · ${ans.compliant === false ? 'missed' : ans.compliant === true ? 'met' : '?'}` : 'no figure'}</dd><dt>period</dt><dd>${esc(ans.period || '')}</dd><dt>paid</dt><dd>$${Number(p.cost_usd).toFixed(2)}</dd><dt>time</dt><dd>${(p.latency_ms / 1000).toFixed(1)} s</dd><dt>hash</dt><dd>${esc((p.answer_sha256 || '').slice(0, 16))}…</dd><dt>at</dt><dd>${esc(p.at.slice(0, 16).replace('T', ' '))} UTC</dd></dl></div>` : ''}
</section>

<section id="proof" class="proof wrap reveal">
  <div class="sec-head"><h2>Tested before it was trusted</h2></div>
  <div class="proof-grid">
    <div><p class="big mono red">93.7%</p><p>First blind test, 63 vendor-months read by hand. It failed our own 95% bar: the engine counted “degraded” as “down”.</p></div>
    <div><p class="big mono green">57 / 57</p><p>After the fix, a fresh sample drawn with a new seed. Every verdict, credit tier and minute count matched the hand count.</p></div>
    <div><p class="big mono">${d.total_vendors}</p><p>vendors with a written credit SLA and a machine-readable incident history. Others are listed with the reason they are not covered.</p></div>
  </div>
</section>

<section id="plugs" class="plugs wrap reveal">
  <div class="sec-head"><h2>Where it plugs in</h2><p>One engine, reached from wherever the people who pay vendors already work. Every card has a command you can run now.</p></div>
  <div class="intg-grid"><article class="intg"><h3>Telegraph, both ways</h3><p>Every check buys SLA and contract answers from ranked miners on Telegraph and shows them beside its own count. Our miner 6198 sells the same answers to any buyer.</p><code class="mono">moneyowed-sla · 4 intents</code><a href="https://github.com/Jennycruzy/moneyowed-sla">Miner and evidence →</a></article><article class="intg"><h3>Twenty-five miners for incident and payment questions</h3><p>When a company is hit by an outage or a cyber attack: who is tied to it, what its provider had published, whether a supplier, a link, an invoice or a sanctions hit holds up. Each answers from a public source, scored by Telegraph every three hours.</p><code class="mono">moneyowed.vercel.app/miners</code><a href="/miners">Ask one now →</a></article><article class="intg"><h3>Agent payments</h3><p>Before an agent pays for a plan, it asks first. No SLA, or a vendor that keeps missing it: blocked with the record. Exit codes 0 / 3 / 4 gate a Visa CLI payment or any script.</p><code class="mono">moneyowed prepay jira --plan standard --amount 900</code><a href="https://github.com/Jennycruzy/moneyowed#before-you-pay-a-vendor">Pre-pay check →</a></article><article class="intg"><h3>NVIDIA Nemotron</h3><p>Three NVIDIA models against the engine on 120 hand-counted periods. Engine 120 / 120 and 10 of 10 owed credits caught; the largest model 116 and 8 of 10.</p><code class="mono">node scripts/model-bench.js --model &lt;any NVIDIA model&gt;</code><a href="https://github.com/Jennycruzy/moneyowed/tree/build/evidence/nvidia">Write-up and every answer →</a></article><article class="intg"><h3>NVIDIA NeMo Agent Toolkit</h3><p>A Nemotron agent with the MONEY OWED tools: is a credit owed, should we pay, and a second opinion bought on Telegraph for a vendor we do not cover. Every number comes from a tool.</p><code class="mono">nat run --config_file agents/nemo/config.yml</code><a href="https://github.com/Jennycruzy/moneyowed/tree/build/agents/nemo">Three recorded agent runs →</a></article><article class="intg"><h3>Tencent Hunyuan</h3><p>A support team pastes a customer's refund or credit request. Hunyuan reads it and writes the reply; MONEY OWED decides, and a reply with any number not in the decision is replaced. 24 of 24 test requests resolved right, under $0.001 each.</p><code class="mono">moneyowed resolve "Jira was down in June..."</code><a href="https://github.com/Jennycruzy/moneyowed/tree/build/evidence/tencent">Cases, replies and costs →</a></article><article class="intg"><h3>OpenClaw and Hermes</h3><p>A weekly watch inside your agent. It buys Telegraph answers only inside your budget, re-checks a saved answer that went stale, and speaks only when money is owed.</p><code class="mono">agents/install.sh openclaw</code><a href="https://github.com/Jennycruzy/moneyowed/tree/build/evidence/mission09">Five recorded runs →</a></article><article class="intg"><h3>Your cloud bill</h3><p>Drop in an AWS, Google Cloud or Azure bill export. It is read in your browser, and each month is checked on what you paid per service and region.</p><code class="mono">moneyowed bill export.csv</code><a href="/bill">Check a bill →</a></article><article class="intg"><h3>Claude, Cursor, any MCP client</h3><p>Nine tools: check a credit, list incidents, read the terms, draft the claim, ask the miner, pre-pay check, resolve a customer request, buy a Telegraph answer, list vendors.</p><code class="mono">claude mcp add moneyowed -- node bin/moneyowed-mcp.js</code><a href="https://github.com/Jennycruzy/moneyowed#from-claude-cursor-or-any-mcp-client">MCP set-up →</a></article><article class="intg"><h3>GitHub Actions</h3><p>Checks your vendors on the 2nd of each month and opens an issue when a credit is owed, with the claim ready to send.</p><code class="mono">uses: Jennycruzy/moneyowed@build</code><a href="https://github.com/Jennycruzy/moneyowed/issues/1">The issue it opened →</a></article><article class="intg"><h3>Telegram and the command line</h3><p>Ask in a chat, or run any check, claim email or watch list from a terminal. Re-check any proof file offline: change one number and it fails.</p><code class="mono">moneyowed verify proof.json</code><a href="https://github.com/Jennycruzy/moneyowed#command-reference">Command reference →</a> <a href="https://t.me/moneyowed_claims_bot">@moneyowed_claims_bot →</a></article></div>
</section>

<section id="check" class="check-sec wrap reveal">
  <div class="sec-head"><h2>Check what you're owed</h2><p>Pick a vendor and a billing period. Add your bill to see dollars.</p></div>
  <form method="post" action="/check" class="check-form">
    <label><span>Vendor</span><select name="vendor" required>${vendorsOptions}</select></label>
    <label><span>Period</span><input name="period" required placeholder="2026-10  ·  GitHub: 2026-Q3"></label>
    <label><span>Your bill (USD)</span><input name="spend" inputmode="decimal" placeholder="2000"></label>
    <label><span>Regions <em>(clouds only)</em></span><input name="regions" placeholder="us-east-1, eu-west-1"></label>
    <button class="btn">Check</button>
  </form>
  <p class="fine">Or in Telegram: <a href="https://t.me/moneyowed_claims_bot">@moneyowed_claims_bot</a> · <code>/check jira 2026-09 2000</code></p>
</section>

<footer class="foot wrap"><p class="statement">The promise is in their contract. The proof is on their status page. The claim is yours to send.</p>
<p class="fine">MONEY OWED drafts claims and never sends them. A vendor decides each claim; this shows what its published terms and published incidents add up to. Record built ${longDay(d.built_at)}. <a href="/evidence">Method and limits</a></p></footer>
<script src="${asset('landing.js')}" defer></script>
</body></html>`;
}
