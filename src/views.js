// HTML helpers and the shared shell for every page after the landing page (same nav, type and footer as the landing).
import fs from 'node:fs';
import crypto from 'node:crypto';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n) => (n == null ? '' : `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
// trailing zeros are dropped only after a decimal point: 99.900 -> 99.9, but 100 stays 100
export const pct = (n) => { if (n == null) return ''; const x = Number(n); const t = x.toFixed(x % 1 === 0 ? 0 : x >= 99 ? 3 : 2); return `${t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t}%`; };
export const dt = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) : 'ongoing');
export const dayOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
// When a claim window closes, as a moment: "00:00 UTC on 16 Jul 2026".
export const closesAt = (d) => (d ? `${new Date(d).toISOString().slice(11, 16)} UTC on ${longDay(d)}` : '');
export const longDay = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const LABEL = { OWED: 'Owed', NOT_OWED: 'Not owed', WINDOW_CLOSED: 'Window closed', PERIOD_OPEN: 'Period open', TERMS_CHANGED: 'Terms changed', NO_HISTORY: 'No history', VENDOR_NOT_COVERED: 'Not covered', PLAN_NOT_COVERED: 'No SLA on that plan', BAD_INPUT: 'Check the input', LIMIT_REACHED: 'Spending limit' };
export const badge = (code) => `<span class="badge b-${esc(code)}">${esc(LABEL[code] || code)}</span>`;

// Each static file is addressed with a short hash of its bytes, so a page never runs beside an older cached copy of its script or styles.
const STATIC = new URL('../static/', import.meta.url), seen = new Map();
export const asset = (name) => { if (!seen.has(name)) { let v = ''; try { v = crypto.createHash('sha1').update(fs.readFileSync(new URL(name, STATIC))).digest('hex').slice(0, 8); } catch { /* a missing file keeps the bare address */ } seen.set(name, `/static/${name}${v ? `?v=${v}` : ''}`); } return seen.get(name); };

const NAV = [['/miners', 'Miners', 'miners', ''], ['/record', 'Record', 'record', 'hide-xs'], ['/evidence', 'Evidence', 'evidence', 'hide-xs']];

// opts: { active: 'check'|'record'|'evidence'|'claim', description }
export function page(title, body, opts = {}) {
  const links = NAV.map(([href, label, key, cls]) => `<a${cls ? ` class="${cls}"` : ''} href="${href}"${opts.active === key ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · MONEY OWED</title><meta name="description" content="${esc(opts.description || 'Find the SLA credits your vendors owe you, proved incident by incident, with the claim drafted.')}">
<link rel="preload" href="/static/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('site.css')}"></head><body class="app">
<header class="nav wrap"><a class="brand" href="/"><span class="mark" aria-hidden="true"></span>MONEY OWED</a>
<nav><a class="hide-sm" href="/#year">The year</a><a class="hide-sm" href="/#how">How it decides</a>${links}<a class="btn small"${opts.active === 'check' ? ' aria-current="page"' : ''} href="/check">Check yours</a></nav></header>
<main class="wrap">${body}</main>
<footer class="foot wrap"><nav class="foot-nav"><a href="/">Home</a><a href="/check">Check yours</a><a href="/miners">Ask the miners</a><a href="/record">Record</a><a href="/evidence">Evidence</a><a href="/pricing">Pricing</a><a href="/nvidia">NVIDIA</a><a href="/tencent">Tencent</a><a href="/statseeker">Statseeker</a><a href="/mainnet">Mainnet</a><a href="/renewal">Renewal pack</a><a href="/contract">Bring your own SLA</a><a href="/sample-invoice">Browser extension</a><a href="https://t.me/moneyowed_claims_bot">Telegram bot</a></nav><p class="statement">The promise is in their contract. The proof is on their status page. The claim is yours to send.</p>
<p class="fine">MONEY OWED drafts claims and never sends them. Telegraph payments run on testnet. <a href="/evidence">Method and limits</a></p></footer>
<script src="${asset('app.js')}" defer></script>
</body></html>`;
}

// Page header: small label, large title, optional lede.
export const phead = (label, title, lede = '') => `<header class="phead">${label ? `<p class="k">${label}</p>` : ''}<h1>${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</header>`;
