// The bill is read here, in the browser. Only { vendor, month, spend per covered service, regions } goes to /api/check.
import { readBill } from '/static/bill.js';
const out = document.getElementById('billout');
const name = document.getElementById('billname');
const fmt = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function check(body) {
  for (let i = 0; i < 8; i++) {
    const r = await fetch('/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429 || r.status === 503) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
    try { return await r.json(); } catch { return { code: `HTTP_${r.status}`, error: `the server answered HTTP ${r.status}` }; }
  }
  return { code: 'BUSY', error: 'the server is busy; try again in a minute' };
}

async function run(text, label) {
  name.textContent = label;
  let b;
  try { b = readBill(text); } catch (e) { out.innerHTML = `<p class="panel pad">${esc(e.message)}</p>`; return; }
  out.innerHTML = `<p class="fine">Read ${b.months.length} month${b.months.length === 1 ? '' : 's'} of ${b.format.toUpperCase()} billing in this browser. Checking each month...</p>`;
  const rows = []; let owedNow = 0; let missed = 0;
  for (const m of b.months) {
    const r = await check({ vendor: b.vendor, period: m.period, spend: m.spend, regions: m.regions.length ? m.regions : undefined, evidence: 'none' });
    const covered = Object.values(m.spend).reduce((t, v) => t + v, 0);
    const other = Object.entries(m.not_covered);
    const credits = (r.services || []).filter((x) => x.credit_usd > 0);
    const sum = credits.reduce((t, x) => t + x.credit_usd, 0);
    if (r.code === 'OWED') owedNow += sum; else if (r.code === 'WINDOW_CLOSED') missed += sum;
    const verdict = r.error ? esc(`${r.code}: ${r.error}`)
      : !credits.length ? (r.code === 'PERIOD_OPEN' ? 'Period still running, nothing owed so far' : 'Nothing owed')
      : r.code === 'OWED' ? `<b>${fmt(sum)} owed</b>, claim by ${esc(r.last_day)}`
      : r.code === 'WINDOW_CLOSED' ? `${fmt(sum)} was owed; the last day to claim was ${esc(r.last_day)}` : esc(r.code);
    rows.push(`<tr><td class="mono">${esc(m.period)}</td><td>${Object.entries(m.spend).map(([k, v]) => `${esc(k)} ${fmt(v)}`).join('<br>')}${other.length ? `<br><span class="fine">no uptime credit: ${other.map(([k, v]) => `${esc(k)} ${fmt(v)}`).join(', ')}</span>` : ''}</td><td>${esc(m.regions.join(', ') || 'none named')}</td><td>${credits.map((x) => `${esc(x.service)}: ${x.uptime_pct}% vs ${x.threshold_pct}%, ${x.credit_pct}% of ${fmt(x.fee)}`).join('<br>')}${credits.length ? '<br>' : ''}${verdict}${r.id ? ` <a href="/check/${esc(r.id)}">details</a>` : ''}</td></tr>`);
    out.innerHTML = `<div class="tscroll"><table><thead><tr><th>Month</th><th>Covered spend</th><th>Regions</th><th>Result</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }
  out.innerHTML += `<p class="lede" style="margin-top:18px">Owed now: <b>${fmt(owedNow)}</b>${missed ? `. Missed because nobody claimed in time: <b>${fmt(missed)}</b>` : ''}.</p>`;
}

document.getElementById('billfile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) run(await f.text(), f.name); });
for (const a of document.querySelectorAll('[data-sample]')) a.addEventListener('click', async (e) => { e.preventDefault(); run(await (await fetch(a.href)).text(), `sample: ${a.textContent}`); });
