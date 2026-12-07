// One page per partner entry. Each has its own repo with the full results and a way to rerun them; these pages give
// the result, the evidence links and the rerun command.
import { page, phead } from './views.js';

const GH = 'https://github.com/Jennycruzy';
const repoLink = (r) => `<a href="${GH}/${r}">github.com/Jennycruzy/${r}</a>`;
const ENTRIES = [
  ['/nvidia', 'NVIDIA', 'Nemotron in the NeMo Agent Toolkit', '#22, #23', 'moneyowed-nvidia'],
  ['/tencent', 'Tencent', 'Customer requests resolved with Hunyuan', '#30, #02', 'moneyowed-tencent'],
  ['/statseeker', 'Statseeker, Walmart, CVS', 'Carrier SLA credits across 2,000 stores', '#39–#44', 'moneyowed-statseeker'],
  ['/mainnet', 'Mainnet', 'Every real-USDC transaction, rechecked', 'Solana, Base', 'moneyowed-mainnet'],
];
const others = (me) => `<section class="block"><div class="block-head"><h2>The other entries</h2><p>Each one has its own repo and results. They share the MONEY OWED engine.</p></div>
<div class="cards4">${ENTRIES.filter((e) => e[0] !== me).map(([href, who, what, uc]) => `<a class="mini" href="${href}"><span class="k">${who} · ${uc}</span><span>${what}</span></a>`).join('')}<a class="mini" href="${GH}/moneyowed-sla"><span class="k">Telegraph miner 6198</span><span>SLA, uptime, API health and contract answers for any buyer</span></a></div></section>`;
const rerun = (repo, cmds, note) => `<section class="block"><div class="block-head"><h2>Rerun it</h2><p>${note}</p></div>
<pre class="mono code">git clone ${GH}/${repo} &amp;&amp; cd ${repo}
${cmds}</pre><p>Repo: ${repoLink(repo)}</p></section>`;
const table = (head, rows) => `<div class="tscroll"><table class="ev-t"><thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num mono"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export function nvidiaPage() {
  return page('NVIDIA', `${phead('NVIDIA · Telegraph #22, #23', 'Nemotron agents that get vendor credits right', 'A NeMo Agent Toolkit agent on Nemotron uses MONEY OWED\'s tools: MONEY OWED decides from the vendor\'s own records and SLA, Nemotron plans the steps and writes the answer. Run on 7 December 2026 through NVIDIA\'s API.')}
<div class="stats"><div><p class="big mono green">12 / 12</p><p>Jobs completed by Nemotron 3 Ultra 550B with MONEY OWED's tools: credit owed, amount, last day to claim, whether to pay.</p></div><div><p class="big mono">$0.0060</p><p>Cost per completed job, counted from the tokens NVIDIA's API reported.</p></div><div><p class="big mono red">2 / 12</p><p>The same model with no tools. Most answers said it could not tell.</p></div></div>
<section class="block"><div class="block-head"><h2>Cost per completed job</h2><p>Twelve fixed jobs, the right answer to each written before the run. A job counts only if the final answer states every required fact.</p></div>
${table(['Setup', 'Completed', 'Cost of all 12', 'Per completed job', 'Median time'], [
    ['<strong>Ultra 550B + MONEY OWED tools</strong> (NeMo Agent Toolkit)', '<strong>12 / 12</strong>', '$0.0714', '<strong>$0.0060</strong>', '36 s'],
    ['Lightning 30B + MONEY OWED tools', '10 / 12', '$0.0126', '$0.0013', '33 s'],
    ['Ultra 550B, no tools', '2 / 12', '$0.0210', '$0.0105', '22 s'],
    ['Lightning 30B, no tools', '0 / 12', '$0.0040', 'none completed', '17 s']])}
<p>Lightning with the tools is five times cheaper per job, but it checked Jira instead of Jira Service Management and read "window closed" as "no credit owed". Every transcript is in the repo: <a href="${GH}/moneyowed-nvidia/tree/main/evidence/agent">evidence/agent</a>.</p></section>
<section class="block"><div class="block-head"><h2>Deciding alone, in dollars</h2><p>Each model given the vendor's incident records and SLA for 120 hand-counted service-periods, at $10,000 a period.</p></div>
${table(['Deciding', 'Owed', 'Recovered', 'Missed', 'Claimed wrongly'], [
    ['<strong>MONEY OWED rules engine</strong>', '$11,500', '<strong>$11,500</strong>', '<strong>$0</strong>', '<strong>$0</strong>'],
    ['Nemotron 3 Ultra 550B', '$11,500', '$8,000', '$3,500', '$200'],
    ['Nemotron 3.5 Bolt E4B', '$11,500', '$9,000', '$2,500', '$11,500'],
    ['Nemotron 3.5 Lightning 30B', '$11,500', '$5,076', '$6,424', '$2,500']])}
<p>The strongest model leaves 30% of the money owed unclaimed. So the agent leaves the decision to the tools and the language to Nemotron.</p></section>
${rerun('moneyowed-nvidia', 'npm install\nnpm run dollars                      # no key needed\nNVIDIA_API_KEY=nvapi-... npm run agent -- --model nvidia/nemotron-3-ultra-550b-a55b', 'The dollars table needs no key. The agent needs an NVIDIA API key and the NeMo Agent Toolkit (setup in the repo).')}
${others('/nvidia')}`, { description: 'Nemotron in the NeMo Agent Toolkit with MONEY OWED: 12 of 12 vendor-credit jobs at $0.006 each.' });
}

export function tencentPage() {
  return page('Tencent Hunyuan', `${phead('Tencent · Telegraph #30, #02', 'Refund and credit requests, resolved with Hunyuan', 'A support team gets "your service was down, we want our money back" every day. Hunyuan reads the customer\'s message and writes the reply; MONEY OWED decides from the vendor\'s own outage records and SLA; code checks every number in the reply before it goes out.')}
<div class="stats"><div><p class="big mono green">24 / 24</p><p>Customer messages resolved right by Hunyuan hy4-flash with MONEY OWED, run 7 December 2026.</p></div><div><p class="big mono">$0.0001</p><p>Model cost per case.</p></div><div><p class="big mono red">2 / 22</p><p>Hunyuan with only the message: it sends the customer back for outage times the vendor already published.</p></div></div>
<section class="block"><div class="block-head"><h2>The same customers, three ways</h2><p>24 messages written the way customers write: yearly bills, "last month", a plan with no SLA, regions, vendors not covered. Right answers written before the first run.</p></div>
${table(['How the request is handled', 'Resolved right', 'Cost per case'], [
    ['<strong>Hunyuan hy4-flash + MONEY OWED</strong>', '<strong>24 / 24</strong>', '<strong>$0.0001</strong>'],
    ['Hunyuan hy4 + MONEY OWED (1 Dec)', '24 / 24', '$0.0006'],
    ['Hunyuan hy4-flash, message only', '2 / 22', '$0.00005'],
    ['Hunyuan hy4, message only', '1 / 22', '$0.0005']])}</section>
<section class="block"><div class="block-head"><h2>Hunyuan given the records, deciding itself</h2><p>120 hand-counted service-periods at $10,000 each.</p></div>
${table(['Deciding', 'Owed', 'Recovered', 'Missed', 'Claimed wrongly'], [
    ['<strong>MONEY OWED engine</strong> (Hunyuan reads and writes)', '$11,500', '<strong>$11,500</strong>', '<strong>$0</strong>', '<strong>$0</strong>'],
    ['Hunyuan hy4-flash', '$11,500', '$8,000', '$3,500', '$1,400'],
    ['Hunyuan hy4, reasoning on', '$11,500', '$1,000', '$10,500', '$0']])}
<p>Try one now: <a href="/check">check a vendor</a>, or from the command line <code>npx moneyowed resolve "Jira was down in June 2026, we pay 12,000 USD a year"</code>.</p></section>
${rerun('moneyowed-tencent', 'npm install\nnpm run dollars                      # no key needed\nOPENROUTER_API_KEY=... npm run with-moneyowed', 'The dollars table needs no key; the 24 cases need an OpenRouter key (about $0.003 a run).')}
${others('/tencent')}`, { description: 'Tencent Hunyuan with MONEY OWED: 24 of 24 customer requests resolved right at $0.0001 a case.' });
}

export function statseekerPage() {
  return page('Statseeker', `${phead('Statseeker, Walmart, CVS · Telegraph #39–#44', 'Carrier SLA credits across 2,000 stores', 'Statseeker sees every store circuit go down. MONEY OWED reads Statseeker, applies Verizon, Lumen and AT&T\'s own SLA terms (tickets, maintenance, the store\'s own power, claim windows) and gives the credit owed per circuit, a claim letter per carrier, and the circuits down right now with no ticket open.')}
<div class="stats"><div><p class="big mono green">$112,132</p><p>Credits owed under the carriers' terms over three months; $86,650 still claimable, with the letters ready.</p></div><div><p class="big mono red">$25,482</p><p>Already lost to claim deadlines. Verizon takes claims only within 30 days of the trouble ticket.</p></div><div><p class="big mono red">$26,480</p><p>Lost because no trouble ticket was opened: Verizon and Lumen count only ticketed time.</p></div></div>
<section class="block"><div class="block-head"><h2>Three months, by carrier</h2><p>2,000 stores (757 pharmacies), 4,165 circuits, September to November 2026, as of 7 December.</p></div>
${table(['', 'Verizon', 'Lumen', 'AT&amp;T backup', 'All'], [
    ['Owed under the terms', '$24,605', '$87,208', '$319', '<strong>$112,132</strong>'],
    ['Still claimable', '$1,235', '$85,096', '$319', '<strong>$86,650</strong>'],
    ['Lost to the deadline', '$23,370', '$2,112', '$0', '$25,482'],
    ['Lost without a ticket', '$8,825', '$16,984', '$671', '$26,480'],
    ['Uptime-report claim', '$40,845', '$119,592', '$990', '$161,427'],
    ['… which the terms do not pay', '$7,415', '$15,400', '$0', '$22,815']])}
<p>Also found: 57 contract exit rights (Lumen lets a customer leave "without termination liability" after more than 24 hours of unavailability in a month), and 6 circuits down right now with no ticket open.</p></section>
<section class="block"><div class="block-head"><h2>Real and simulated</h2></div>
<p><strong>Real:</strong> the carriers' credit terms, quoted from their own documents with links and hashes; Statseeker's REST API v2.1 calls and response shapes as Statseeker documents them; the claim engine, letters and proof file. <strong>Simulated, and labelled so:</strong> the store estate and its telemetry, made on a fixed seed so every number can be rechecked, served by a small Statseeker-compatible server. Point it at a real Statseeker server and nothing else changes.</p>
<p>Checks: 8 tests, including MONEY OWED's own circuit SLA solver agreeing on all 166 Verizon credits; 13 offline rechecks from the saved Statseeker responses; Statseeker's own availability figure agreeing with its event records on 18,495 of 18,495 device-months.</p></section>
${rerun('moneyowed-statseeker', 'npm install\nnpm run claims       # reads Statseeker, writes the claims and letters\nnpm run recheck      # every number again, no server, no network', 'No key, no account, about 5 seconds.')}
${others('/statseeker')}`, { description: 'Carrier SLA credits across 2,000 stores from Statseeker: $112,132 owed, $25,482 lost to deadlines, $26,480 lost without a ticket.' });
}

export function mainnetPage() {
  const sol = (tx) => `https://explorer.solana.com/tx/${tx}`;
  return page('Mainnet', `${phead('Mainnet · real USDC', 'Every mainnet transaction, rechecked with one command', 'Checks sold to our own buyer agent for real USDC over x402 on Solana and Base, a vendor bill paid in USDC read from Base, and every proof file\'s fingerprint written to Solana mainnet.')}
<div class="stats"><div><p class="big mono green">4 / 4</p><p>Transactions rechecked from public chains by one command, with no key and no account.</p></div><div><p class="big mono">2.5 s</p><p>Our buyer agent's $0.05 USDC payment for a check, settled on Solana mainnet (2.3 s on Base).</p></div><div><p class="big mono">$200</p><p>The credit that check found owed: Bitbucket, November 2026.</p></div></div>
<section class="block"><div class="block-head"><h2>The transactions</h2></div>
${table(['What happened', 'Chain', 'Evidence'], [
    ['Our own buyer agent paid $0.05 USDC over x402 for a check (Bitbucket, Nov 2026, $200 owed)', 'Solana', `<a href="${sol('WGzZ6RwStkvgsafh2XnVWgHcYxhie1Q96HDVBFMuJ1J5gfykvBPFjkQhbdfddmKqgFT2E3vp55kiTsEabGByLtC')}">payment</a>`],
    ['The same check sold for $0.05 USDC', 'Base', '<a href="https://basescan.org/tx/0xd6351a474aab3abf681627a1090ee8cc33c078931998f490d5fe658612ad8fab">payment</a>'],
    ['A vendor bill paid in USDC, read from its own transaction: 0.30 USDC paid, 0.03 USDC credit', 'Base', '<a href="https://basescan.org/tx/0x4ca6b8aa122092a062da634ae01e01b40728fcd8b8c0ff86ccdb06af86c01daf">bill</a>'],
    ['A proof stamp, tried on mainnet by a pre-sign transaction checker before it was sent', 'Solana', `<a href="${GH}/moneyowed-mainnet#the-transactions">stamp and verdict</a>`]])}
<p>Every proof stamp and file is listed in the repo: ${repoLink('moneyowed-mainnet')}.</p></section>
${rerun('moneyowed-mainnet', 'npm install\nnpm run recheck', 'Recomputes each proof from an empty data folder, reads each payment from the chain, and matches each proof to its Solana fingerprint. About a minute.')}
${others('/mainnet')}`, { description: 'MONEY OWED on mainnet: checks sold for real USDC on Solana and Base, every transaction rechecked with one command.' });
}

export const PARTNER_PAGES = { '/nvidia': nvidiaPage, '/tencent': tencentPage, '/statseeker': statseekerPage, '/mainnet': mainnetPage };
