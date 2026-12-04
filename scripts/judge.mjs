#!/usr/bin/env node
// One command for judges: re-runs every keyless claim in the README's "For judges" section from this clone and the
// public API, and prints PASS or FAIL for each. No account, key or wallet. Exit code 0 only if everything passes.
//   node scripts/judge.mjs            (about 1 to 2 minutes; --no-tests skips npm test)
//   node scripts/judge.mjs --buyers   also recounts who paid our miner from Telegraph's public feed (a few more minutes)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.MONEYOWED_SITE || 'https://moneyowed.vercel.app';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moneyowed-judge-'));
const results = [];

const cli = (...args) => {
  const r = spawnSync(process.execPath, [path.join(root, 'bin/moneyowed.js'), ...args], { cwd: root, encoding: 'utf8', timeout: 180000 });
  return { out: `${r.stdout || ''}${r.stderr || ''}`, code: r.status };
};
const getJson = async (p) => (await fetch(`${SITE}${p}`, { signal: AbortSignal.timeout(90000) })).json();
async function step(name, fn) {
  const t = Date.now();
  try {
    const shown = await fn();
    results.push({ name, ok: true, shown, s: (Date.now() - t) / 1000 });
  } catch (e) {
    results.push({ name, ok: false, shown: e.message, s: (Date.now() - t) / 1000 });
  }
  const r = results.at(-1);
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${name}  (${r.s.toFixed(1)} s)\n      ${String(r.shown).split('\n')[0].slice(0, 200)}`);
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const has = (text, ...parts) => { for (const p of parts) expect(text.includes(p), `expected "${p}" in: ${text.slice(0, 300)}`); };

console.log(`MONEY OWED judge check: ${SITE}, clone at ${root}\n`);

// 1. a real credit, as the README describes it
await step('Jira Premium, June 2026, $1,000 bill: $250 owed, 98.97%, window closed 15 Jul', async () => {
  const html = await (await fetch(`${SITE}/check/a4lYkfBx`, { signal: AbortSignal.timeout(60000) })).text();
  has(html, '$250.00 was owed', '15 Jul 2026', '98.97', 'Second opinions from Telegraph', 'Contract terms from Telegraph');
  return 'check page shows the credit, the closing date and both Telegraph sections';
});

// 3. the proof re-checks offline, and an edited proof fails
const proof = path.join(tmp, 'proof.json');
await step('Proof file re-checked offline: VERIFIED', async () => {
  fs.writeFileSync(proof, Buffer.from(await (await fetch(`${SITE}/check/a4lYkfBx/proof.json`)).arrayBuffer()));
  const r = cli('verify', proof);
  expect(r.code === 0, `exit ${r.code}`); has(r.out, 'VERIFIED: same verdict, uptime, minutes, credit and deadline as stated.');
  return 'VERIFIED: same verdict, uptime, minutes, credit and deadline as stated.';
});
await step('An edited proof file fails', async () => {
  const bad = path.join(tmp, 'edited.json');
  fs.writeFileSync(bad, fs.readFileSync(proof, 'utf8').replace('98.97', '99.97'));
  const r = cli('verify', bad);
  expect(r.code !== 0, 'an edited proof passed'); has(r.out, 'NOT VERIFIED');
  return `NOT VERIFIED (exit ${r.code})`;
});

// the same check from the command line
await step('CLI check: Jira 2026-06 on $1,000 gives 98.97% and $250', async () => {
  const r = cli('check', 'jira', '2026-06', '--spend', '1000');
  has(r.out, '98.97%', '445 min counted', 'credit 25% = $250');
  return r.out.split('\n')[1].trim();
});

// 4. the miner endpoints Telegraph calls
await step('Miner SLA_COMPLIANCE_GENERAL: GitHub 2026-Q3 is 99.3761%, breached', async () => {
  const d = await getJson('/sla-compliance?service=GitHub&period=2026-Q3');
  expect(d.uptime_pct === 99.3761 && d.compliant === false, `got ${d.uptime_pct} compliant=${d.compliant}`);
  return d.summary;
});
await step('Miner SLA_COMPLIANCE_GENERAL: Strike API measured by our own probes', async () => {
  const d = await getJson('/sla-compliance?service=strike%20finance%20api&period=last%2024%20hours');
  expect(typeof d.uptime_pct === 'number' && d.sla_target_pct === 99.9, JSON.stringify(d).slice(0, 200));
  has(d.summary, 'one-minute probes');
  return d.summary;
});
await step('Miner SERVER_UPTIME_MONITOR_GENERAL: live probe of github.com', async () => {
  const d = await getJson('/server-uptime?url=https://github.com');
  expect(typeof d.is_up === 'boolean' && d.status_code, JSON.stringify(d).slice(0, 200));
  return d.summary;
});
await step('Miner API_HEALTH_CHECK_GENERAL: api.github.com', async () => {
  const d = await getJson('/api-health?url=https://api.github.com');
  expect(typeof d.healthy === 'boolean', JSON.stringify(d).slice(0, 200));
  return d.summary;
});
const contract = (q) => getJson(`/contract-obligations?contract=${encodeURIComponent(q)}`);
await step('Miner CONTRACT_OBLIGATION_AUDIT_GENERAL: late delivery is non-compliant', async () => {
  const d = await contract('Supplier shall deliver 500 units by 15 March 2026. Supplier delivered the units on 20 March 2026.');
  has(d.summary, 'NON-COMPLIANT'); return d.summary;
});
await step('Miner CONTRACT_OBLIGATION_AUDIT_GENERAL: carrier credit case is 35% of MRC', async () => {
  const d = await contract('SLA 99.95%/mo; credit of MRC 50%<99,25%<99.5,10%<99.9,5%<99.95; +10% if outage>4h; excl maint notice>=72h, customer equip/config/power; claim within 30d. Sep25: circuit down 380 min (carrier fibre cut). Filed 10 Sep. Claims 35%.');
  has(d.summary, 'CREDIT OWED: 35% OF MRC', '99.12%'); return d.summary;
});
await step('Miner CONTRACT_OBLIGATION_AUDIT_GENERAL: minimum purchase, Q2 is a breach', async () => {
  const d = await contract('A distribution agreement requires the distributor to buy a minimum of 1,000 units a quarter. It bought 800 in Q2 and 1,300 in Q3. The contract has no carry-forward clause. Is Q2 a breach?');
  has(d.summary, 'Q2 is a breach', '200 short'); return d.summary;
});
await step('Miner refuses a cloud-metadata address', async () => {
  const d = await getJson('/server-uptime?url=http://169.254.169.254/');
  expect(d.is_up === null && /private or internal/.test(d.error || ''), JSON.stringify(d).slice(0, 200));
  return d.summary;
});

// the other entry points
await step('Pre-pay: Jira Standard has no SLA, DO NOT PAY, exit 3', async () => {
  const r = cli('prepay', 'jira', '--plan', 'standard', '--amount', '900');
  expect(r.code === 3, `exit ${r.code}`); has(r.out, 'DO NOT PAY', 'has no SLA'); return r.out.split('\n')[0];
});
await step('Cloud bill: the Google Cloud sample owed $184 in Aug 2026', async () => {
  const r = cli('bill', 'test/fixtures/bills/gcp-billing-export.csv');
  has(r.out, 'credit 10% of $1,840.00 = $184.00', 'Missed because nobody claimed in time: $184.00'); return 'Compute Engine 99.5071%, $184.00 owed, claim window passed';
});
await step('MCP server: 9 tools, check_credit answers', async () => {
  const msgs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'judge', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_credit', arguments: { vendor: 'jira', period: '2026-06', spend: 1000 } } },
  ];
  const r = spawnSync(process.execPath, [path.join(root, 'bin/moneyowed-mcp.js')], { input: msgs.map((m) => JSON.stringify(m)).join('\n') + '\n', encoding: 'utf8', timeout: 120000 });
  const got = Object.fromEntries(r.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.id).map((m) => [m.id, m]));
  const tools = got[2]?.result?.tools || [];
  expect(tools.length === 9, `${tools.length} tools`);
  has(JSON.stringify(got[3]?.result || {}), '"credit_usd_total\\": 250');
  return tools.map((t) => t.name).join(', ');
});
await step('Rules engine on the 120 hand-counted service-periods: 120 of 120', async () => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/model-bench.js'), '--engine'], { cwd: root, encoding: 'utf8', timeout: 180000 });
  const d = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  expect(d.all_three_right === 120 && d.owed_caught === 10 && d.said_owed_when_not === 0, JSON.stringify(d));
  return `${d.all_three_right}/120 right, ${d.owed_caught} of ${d.owed_total} owed credits caught, ${d.said_owed_when_not} false claims`;
});
if (process.argv.includes('--buyers')) await step('Who paid our miner, recounted from Telegraph\'s public feed (last 360 hours)', async () => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/independent-buyers.js'), '--hours', '360'], { cwd: root, encoding: 'utf8', timeout: 300000 });
  const d = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  const n = JSON.stringify(d);
  expect(r.status === 0, `exit ${r.status}: ${r.stderr.slice(0, 200)}`);
  return n.slice(0, 200);
});
await step('Purchases log: answers bought through Telegraph, some paid in USDC on Solana devnet', async () => {
  const rows = await getJson('/purchases.json');
  const paid = rows.filter((x) => x.paid);
  const sol = paid.filter((x) => String(x.payment?.network || '').startsWith('solana:'));
  expect(paid.length > 0 && sol.length > 0, `${paid.length} paid, ${sol.length} on Solana`);
  return `${paid.length} paid answers from ${new Set(paid.map((x) => x.miner_id)).size} miner ids; ${sol.length} paid on Solana devnet, e.g. ${sol[0].payment.tx || sol[0].payment.transaction || ''}`;
});

// mainnet: real USDC sales on Solana and Base, proofs recomputed offline and matched to their Solana mainnet stamps
const SOL_RPCS = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'];
const BASE_RPCS = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];
async function rpcAny(urls, method, params) {
  let last;
  for (const u of urls) {
    try {
      const j = await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) })).json();
      if (j.result) return j.result;
      last = new Error(`${u}: ${j.error?.message || 'no result'}`);
    } catch (e) { last = e; }
  }
  throw last;
}
await step('Mainnet: checks sold for real USDC on Solana and Base, every proof VERIFIED and STAMPED on Solana mainnet', async () => {
  const dir = path.join(root, 'evidence/mainnet');
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8'));
  const shown = [];
  for (const r of run.runs) {
    let v = cli('verify', path.join(dir, r.proof), '--stamp', r.stamp_tx, '--rpc', SOL_RPCS[0]);
    if (!v.out.includes('STAMPED')) v = cli('verify', path.join(dir, r.proof), '--stamp', r.stamp_tx, '--rpc', SOL_RPCS[1]);
    expect(v.code === 0, `${r.check_id}: exit ${v.code}: ${v.out.slice(-300)}`);
    has(v.out, 'VERIFIED: same verdict', 'STAMPED');
    if (r.kind !== 'sale') { shown.push(`${r.check_id} USDC bill ${r.verdict}`); continue; }
    if (r.chain === 'solana') {
      const tx = await rpcAny(SOL_RPCS, 'getTransaction', [r.payment_tx, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'finalized' }]);
      expect(!tx.meta.err, 'Solana payment failed');
      const bal = (list, owner) => Number(list.find((b) => b.owner === owner && b.mint === run.usdc.solana)?.uiTokenAmount.uiAmountString || 0);
      const got = bal(tx.meta.postTokenBalances, r.seller) - bal(tx.meta.preTokenBalances, r.seller);
      const paid = bal(tx.meta.preTokenBalances, r.buyer) - bal(tx.meta.postTokenBalances, r.buyer);
      expect(Math.abs(got - r.amount_usd) < 1e-6 && Math.abs(paid - r.amount_usd) < 1e-6, `Solana: seller +${got}, buyer -${paid}`);
    } else {
      const rc = await rpcAny(BASE_RPCS, 'eth_getTransactionReceipt', [r.payment_tx]);
      expect(rc.status === '0x1', 'Base payment failed');
      const topic = (a) => `0x${'0'.repeat(24)}${a.slice(2).toLowerCase()}`;
      const log = rc.logs.find((l) => l.address.toLowerCase() === run.usdc.base.toLowerCase() && l.topics[1] === topic(r.buyer) && l.topics[2] === topic(r.seller));
      expect(log && Number(BigInt(log.data)) / 1e6 === r.amount_usd, 'no USDC transfer buyer -> seller on Base');
    }
    shown.push(`${r.check_id} ${r.verdict}, $${r.amount_usd} USDC on ${r.chain} mainnet`);
  }
  return shown.join('; ');
});

if (!process.argv.includes('--no-tests')) {
  await step('npm test: every unit and replay test passes', async () => {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...fs.readdirSync(path.join(root, 'test')).filter((f) => f.endsWith('.test.js')).map((f) => path.join('test', f))], { cwd: root, encoding: 'utf8', timeout: 600000 });
    const pass = Number((r.stdout.match(/^# pass (\d+)/m) || [])[1]);
    const fail = Number((r.stdout.match(/^# fail (\d+)/m) || [])[1]);
    expect(r.status === 0 && fail === 0, `pass ${pass}, fail ${fail}`);
    return `${pass} passed, 0 failed`;
  });
}

fs.rmSync(tmp, { recursive: true, force: true });
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length} of ${results.length} passed${bad.length ? `; failed: ${bad.map((r) => r.name).join('; ')}` : ''}`);
process.exit(bad.length ? 1 : 0);
