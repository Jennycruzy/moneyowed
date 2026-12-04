#!/usr/bin/env node
// MONEY OWED command line.
//   moneyowed check <vendor> <period> [--plan p] [--spend 6000] [--paid-in ETH] [--region us-east-1] [--api https://...]
//   moneyowed verify <proof.json> [--stamp <solana tx>]   recompute a downloaded proof offline; --stamp also checks its fingerprint on Solana
//   moneyowed vendors [--api https://...]
//   moneyowed claim <check id> [--customer "Acme Ltd"] [--account org-123]
//   moneyowed watch add <vendor> [--plan p] [--spend 2000] [--region us-east-1]   (also: remove, list, budget, run)
//   moneyowed resolve "<customer message>" [--json] [--telegraph 1]   a customer's credit or refund request, resolved
//   moneyowed prepay <vendor> --plan p [--amount 2000] [--region us-east-1] [--pay-to 0x...] [--watch]   pay, block or hold before paying
//   moneyowed readiness [--json]   is this setup safe to spend money: network, limits, keys, balance (signs and pays nothing)
//   moneyowed bill <export.csv> [--json]   your cloud bill (AWS CUR, Google Cloud or Azure export): the exact credit per month; the file never leaves your machine
import fs from 'node:fs';

const API = 'https://moneyowed.38-49-216-59.sslip.io';
const [cmd, ...rest] = process.argv.slice(2);
const flags = {}; const args = [];
for (let i = 0; i < rest.length; i++) { if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? '1' : rest[++i]; else args.push(rest[i]); }
const api = flags.api || process.env.MONEYOWED_API || API;
const mark = (ok) => (ok ? '  ok ' : ' FAIL');

async function main() {
  if (cmd === 'verify') {
    if (!args[0]) return usage();
    const { verifyProof } = await import('../src/proof.js');
    const proof = JSON.parse(fs.readFileSync(args[0], 'utf8'));
    console.log(`Recomputing ${proof.card?.name} ${proof.input?.period} from the records inside the proof (no network)...`);
    const v = await verifyProof(proof);
    for (const c of v.checks) console.log(`${mark(c.ok)}  ${c.name}${c.detail ? `  (${c.detail})` : ''}`);
    console.log(v.ok ? '\nVERIFIED: same verdict, uptime, minutes, credit and deadline as stated.' : '\nNOT VERIFIED: see the FAIL lines above.');
    if (flags.stamp) {
      // the fingerprint written to Solana when the check was made: same file, and when
      const { readStamp, STAMP_RPC } = await import('../src/stamp.js');
      const st = await readStamp({ signature: flags.stamp, rpc: flags.rpc || STAMP_RPC[flags.cluster || 'devnet'] });
      // the fingerprint of the file's actual content, recomputed, not the one written inside it
      const same = st && st.sha256 === v.content_sha256;
      console.log(`${mark(same)}  Solana stamp ${flags.stamp.slice(0, 16)}…: ${st ? `${st.memo}, block time ${st.block_time}` : 'transaction not found'}`);
      console.log(same ? `STAMPED: this exact proof file was written to Solana at ${st.block_time}.` : 'NOT STAMPED: the fingerprint on Solana is not this file\'s.');
      process.exit(v.ok && same ? 0 : 1);
    }
    process.exit(v.ok ? 0 : 1);
  }
  if (cmd === 'check') {
    const [vendor, period] = args;
    if (!vendor || !period) return usage();
    const body = { vendor, period, plan: flags.plan, spend: flags.spend, paid_in: flags['paid-in'], regions: flags.region, evidence: 'none' };
    const r = await (await fetch(`${api}/api/check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
    if (r.error) { console.error(`${r.code}: ${r.error}`); process.exit(2); }
    console.log(`${r.vendor_name} ${r.plan_label}, ${r.period}: ${r.code}`);
    for (const s of r.services) console.log(`  ${s.service}: ${s.uptime_pct}% vs ${s.threshold_pct}% promised, ${s.covered_minutes} min counted, credit ${s.credit_pct}%${s.credit_coin != null ? ` = ${s.credit_coin} ${r.paid_in.symbol}${s.credit_usd != null ? ` (about $${s.credit_usd})` : ''}` : s.credit_usd != null ? ` = $${s.credit_usd}` : ''}`);
    if (r.paid_in) console.log(r.paid_in.price_usd ? `  1 ${r.paid_in.symbol} = $${r.paid_in.price_usd}, bought from Argus (miner ${r.paid_in.miner_id}) on Telegraph for $${r.paid_in.cost_usd}` : `  no ${r.paid_in.symbol} price this time (${r.paid_in.error}); credit shown in ${r.paid_in.symbol} only`);
    if (r.deadline) console.log(`  claim by ${String(r.deadline).slice(0, 10)} (${r.deadline_rule})`);
    console.log(`  details ${api}/check/${r.id}   proof ${api}/check/${r.id}/proof.json`);
    return;
  }
  if (cmd === 'claim') {
    if (!args[0]) return usage();
    const r = await fetch(`${api}/check/${encodeURIComponent(args[0])}.json`);
    if (!r.ok) { console.error(`no check ${args[0]} (HTTP ${r.status})`); process.exit(2); }
    const { draftClaim } = await import('../src/claim.js');
    const result = await r.json();
    const d = draftClaim(result, { customer: flags.customer, account: flags.account });
    console.log(d.body);
    const l = await fetch(`${api}/api/claim-link/${encodeURIComponent(result.vendor)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (l) console.log(`\n---\nSend it to: ${l.open.replace(/^mailto:/, '')} (${l.from})\n${l.label.text}`);
    return;
  }
  if (cmd === 'watch') return watch();
  if (cmd === 'prepay') {
    if (!args[0]) return usage();
    const { prepayCheck, prepayText } = await import('../src/prepay.js');
    // the public API allows about 10 checks a minute per address: wait and retry instead of failing
    const call = async (p, init) => {
      for (let attempt = 0; ; attempt++) {
        const r = await fetch(`${api}${p}`, init);
        if ((r.status === 429 || r.status === 503) && attempt < 8) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
        const text = await r.text();
        let j; try { j = JSON.parse(text); } catch { throw new Error(`HTTP ${r.status}`); }
        if (!r.ok) throw new Error(`${j.code ? `${j.code}: ` : ''}${j.error?.message || j.error || `HTTP ${r.status}`}`);
        return j;
      }
    };
    const io = { getJson: (p) => call(p), postJson: (p, b) => call(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) };
    const r = await prepayCheck({ vendor: args[0], plan: flags.plan, amount: flags.amount != null ? Number(flags.amount) : undefined, regions: flags.region ? flags.region.split(',') : [], pay_to: flags['pay-to'], chain: flags.chain }, io);
    if (flags.json) console.log(JSON.stringify(r, null, 1)); else console.log(prepayText(r, { watching: Boolean(flags.watch) }));
    if (r.decision === 'ALLOW' && flags.watch) {
      const W = await import('../src/watch.js');
      const cfg = W.loadConfig();
      cfg.vendors = cfg.vendors.filter((x) => W.entryKey(x) !== W.entryKey(r.watch)).concat(r.watch);
      W.saveConfig(cfg);
      console.log(`  Now watching ${W.entryLabel(r.watch)} every month for the uptime it promised.`);
    }
    process.exit({ ALLOW: 0, BLOCK: 3, HOLD: 4 }[r.decision]);
  }
  if (cmd === 'resolve') {
    const message = args.join(' ') || (flags.file ? fs.readFileSync(flags.file, 'utf8') : '');
    if (!message) return usage();
    const { resolveComplaint, makeLlm } = await import('../src/resolve.js');
    const llm = makeLlm({ model: flags.model });
    if (!llm) { console.error('Set OPENROUTER_API_KEY (or MONEYOWED_LLM_BASE and a key for another OpenAI-compatible endpoint). The default model is Tencent Hunyuan, tencent/hy4.'); process.exit(2); }
    const call = async (p, init) => {
      for (let attempt = 0; ; attempt++) {
        const r = await fetch(`${api}${p}`, init);
        if ((r.status === 429 || r.status === 503) && attempt < 8) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
        const j = await r.json();
        if (!r.ok) throw new Error(`${j.code ? `${j.code}: ` : ''}${j.error?.message || j.error || `HTTP ${r.status}`}`);
        return j;
      }
    };
    let askTelegraph;
    const W = await import('../src/watch.js');
    const key = process.env.TELEGRAPH_PRIVATE_KEY || W.keyFromHome();
    if (key && flags.telegraph) {
      const { Telegraph } = await import('../src/telegraph.js');
      const ledger = { spentToday: () => 0, record: (x) => fs.appendFileSync(`${W.home()}/telegraph-purchases.jsonl`, JSON.stringify(x) + '\n') };
      const tg = new Telegraph({ privateKey: key, ledger, limits: { perBucketUsd: 0.05, globalUsd: 0.05 } });
      askTelegraph = async ({ intent, question, service, period }) => { const p = await tg.ask({ intent, query: question, params: { service, period } }, { bucket: 'resolve' }); return { miner_id: p.miner_id, miner_name: p.miner_name, paid_usd: p.cost_usd, answer: p.answer, answer_sha256: p.answer_sha256 }; };
    }
    const r = await resolveComplaint(message, { llm, api, askTelegraph, getJson: (p) => call(p), postJson: (p, b) => call(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) });
    if (flags.json) { console.log(JSON.stringify(r, null, 1)); return; }
    console.log(`${r.decision}${r.facts.vendor ? `: ${r.facts.plan || r.facts.vendor}${r.facts.period ? `, ${r.facts.period}` : ''}` : r.facts.vendor_named ? `: ${r.facts.vendor_named}` : ''}`);
    if (r.facts.page) console.log(`  decided by MONEY OWED from ${r.facts.vendor}'s incident records and SLA: ${r.facts.page}`);
    if (r.facts.second_source) console.log(`  second source: ${r.facts.second_source.from}, uptime ${r.facts.second_source.uptime_pct}%, paid $${r.facts.second_source.paid_usd}`);
    console.log(`\n${r.reply}\n`);
    console.log(`  reply written by ${r.model}${r.reply_source === 'fixed' ? ` and replaced by the fixed text (it used numbers not in the decision: ${r.guard.unexpected.join(', ')})` : ', every number checked against the decision'}; ${r.model_calls} model calls, $${r.cost_usd.toFixed(4)}, ${r.seconds.toFixed(1)} s`);
    return;
  }
  if (cmd === 'bill') {
    if (!args[0]) return usage();
    const { readBill } = await import('../src/bill.js');
    let b;
    try { b = readBill(fs.readFileSync(args[0], 'utf8')); } catch (e) { console.error(e.message); process.exit(2); }
    // only the totals per service leave this machine, never the bill itself
    const out = [];
    for (const m of b.months) {
      const body = { vendor: b.vendor, period: m.period, spend: m.spend, regions: m.regions.length ? m.regions : undefined, evidence: 'none' };
      let r;
      for (let attempt = 0; ; attempt++) {
        const res = await fetch(`${api}/api/check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        if ((res.status === 429 || res.status === 503) && attempt < 8) { await new Promise((ok) => setTimeout(ok, 7000)); continue; } // the public API allows about 10 checks a minute
        const text = await res.text();
        try { r = JSON.parse(text); } catch { r = { code: 'HTTP_' + res.status, error: `the server answered HTTP ${res.status}` }; }
        break;
      }
      out.push({ ...m, result: r });
    }
    if (flags.json) { console.log(JSON.stringify({ vendor: b.vendor, format: b.format, months: out.map((m) => ({ period: m.period, spend: m.spend, regions: m.regions, not_covered: m.not_covered, code: m.result.code, credit_usd: (m.result.services || []).reduce((t, x) => t + (x.credit_usd || 0), 0), claimable: m.result.code === 'OWED', last_day: m.result.last_day ?? null, check: m.result.id ? `${api}/check/${m.result.id}` : null, error: m.result.error || null })) }, null, 2)); return; }
    const fmt = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    console.log(`${b.format.toUpperCase()} bill export: ${b.months.length} month${b.months.length === 1 ? '' : 's'} (read on this machine; only the totals per service were sent)`);
    let total = 0; let missed = 0;
    for (const m of out) {
      const r = m.result;
      const covered = Object.values(m.spend).reduce((t, v) => t + v, 0);
      const other = Object.values(m.not_covered).reduce((t, v) => t + v, 0);
      console.log(`\n${m.period}: ${fmt(covered)} on covered services${m.regions.length ? ` in ${m.regions.join(', ')}` : ''}${other ? `, ${fmt(other)} on services with no SLA here` : ''}`);
      if (r.error) { console.log(`  ${r.code}: ${r.error}`); continue; }
      const owed = r.services.filter((x) => x.credit_usd > 0);
      if (!owed.length) console.log(`  ${r.code === 'PERIOD_OPEN' ? 'period still running, nothing owed so far' : 'nothing owed'}`);
      for (const x of owed) console.log(`  ${x.service}: ${x.uptime_pct}% vs ${x.threshold_pct}% promised, credit ${x.credit_pct}% of ${fmt(x.fee)} = ${fmt(x.credit_usd)}`);
      const sum = owed.reduce((t, x) => t + x.credit_usd, 0);
      if (owed.length && r.code === 'OWED') { total += sum; console.log(`  owed ${fmt(sum)}, claim by ${r.last_day}   ${api}/check/${r.id}`); }
      else if (owed.length && r.code === 'WINDOW_CLOSED') { missed += sum; console.log(`  ${fmt(sum)} was owed; the last day to claim was ${r.last_day}   ${api}/check/${r.id}`); }
      else if (owed.length) console.log(`  ${r.code}   ${api}/check/${r.id}`);
    }
    console.log(`\nOwed now: ${fmt(total)}${missed ? `. Missed because nobody claimed in time: ${fmt(missed)}` : ''}`);
    return;
  }
  if (cmd === 'readiness') {
    const { readiness } = await import('../src/readiness.js');
    const r = await readiness();
    if (flags.json) { console.log(JSON.stringify(r, null, 1)); process.exit(r.ok ? 0 : 1); }
    console.log(`Readiness for ${r.mode} (nothing is signed or paid):`);
    for (const c of r.checks) console.log(`${c.level === 'ok' ? '  ok ' : c.level === 'WARN' ? ' WARN' : ' FAIL'}  ${c.name}: ${c.detail}${c.fix ? `\n        fix: ${c.fix}` : ''}`);
    console.log(r.ok ? `\nREADY for ${r.mode}${r.warns ? ` (${r.warns} warning${r.warns > 1 ? 's' : ''})` : ''}.` : `\nNOT READY: ${r.fails} check${r.fails > 1 ? 's' : ''} failed. See MAINNET.md.`);
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === 'vendors') {
    const v = await (await fetch(`${api}/api/vendors`)).json();
    for (const c of v) console.log(`${c.vendor.padEnd(26)} ${c.plans.map((p) => `${p.plan} (per ${p.period})`).join(', ')}`);
    return;
  }
  usage();
}
async function watch() {
  const W = await import('../src/watch.js');
  const [sub, vendor] = args;
  const cfg = W.loadConfig();
  if (sub === 'add') {
    if (!vendor) return usage();
    const card = await fetch(`${api}/api/cards/${encodeURIComponent(vendor)}`);
    if (!card.ok) { console.error(`unknown vendor ${vendor}; see: moneyowed vendors`); process.exit(2); }
    const c = await card.json();
    if (flags.plan && !c.plans.some((p) => p.plan === flags.plan)) { console.error(`${vendor} has no plan ${flags.plan}; plans: ${c.plans.map((p) => p.plan).join(', ')}`); process.exit(2); }
    const e = { vendor, ...(flags.plan && { plan: flags.plan }), ...(flags.spend && { spend: Number(flags.spend) }), ...(flags.region && { regions: flags.region.split(',') }) };
    cfg.vendors = cfg.vendors.filter((x) => W.entryKey(x) !== W.entryKey(e)).concat(e);
    W.saveConfig(cfg);
    console.log(`watching ${W.entryLabel(e)}${e.spend ? ` (bill $${e.spend})` : ''}; ${cfg.vendors.length} in the list`);
    return;
  }
  if (sub === 'remove') {
    if (!vendor) return usage();
    cfg.vendors = cfg.vendors.filter((x) => x.vendor !== vendor); W.saveConfig(cfg);
    console.log(`${cfg.vendors.length} in the list`); return;
  }
  if (sub === 'budget') {
    if (flags.run) cfg.budget_usd_per_run = Number(flags.run);
    if (flags.month) cfg.budget_usd_per_month = Number(flags.month);
    W.saveConfig(cfg);
    console.log(`Telegraph budget: $${cfg.budget_usd_per_run} per run, $${cfg.budget_usd_per_month} per month`); return;
  }
  if (sub === 'list') {
    const st = W.loadState();
    for (const e of cfg.vendors) console.log(`${W.entryLabel(e).padEnd(36)} ${e.spend ? `$${e.spend}` : ''}`);
    console.log(`Telegraph budget: $${cfg.budget_usd_per_run} per run, $${cfg.budget_usd_per_month} per month; spent this month $${(st.spend[new Date().toISOString().slice(0, 7)] || 0).toFixed(2)}`);
    const last = st.runs?.at(-1);
    if (last) console.log(`last run ${last.at}: ${last.messages} messages, $${last.spent_usd.toFixed(2)} spent${last.notes.length ? `; ${last.notes.join('; ')}` : ''}`);
    return;
  }
  if (sub === 'run') {
    if (!cfg.vendors.length) { console.error('no vendors yet: moneyowed watch add <vendor> --spend <monthly bill>'); process.exit(2); }
    // the public API allows about 10 checks a minute per address: wait and retry instead of failing
    const call = async (p, init) => {
      for (let attempt = 0; ; attempt++) {
        const r = await fetch(`${api}${p}`, init);
        if (r.status === 429 && attempt < 8) { await new Promise((ok) => setTimeout(ok, 7000)); continue; }
        const text = await r.text();
        let j; try { j = JSON.parse(text); } catch { throw new Error(`HTTP ${r.status}`); }
        if (!r.ok) throw new Error(j.error?.message || j.error || `HTTP ${r.status}`);
        return j;
      }
    };
    const getJson = (p) => call(p);
    const postJson = (p, b) => call(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    const buy = await W.makeBuyer({ privateKey: process.env.TELEGRAPH_PRIVATE_KEY || W.keyFromHome(), ownMinerId: cfg.own_miner_id });
    const st = W.loadState();
    const out = await W.runWatch(cfg, st, { getJson, postJson, buy }, { api, now: flags.now ? new Date(flags.now) : new Date() });
    if (flags['dry-run'] === undefined) W.saveState(st);
    // nothing to say: OpenClaw stays quiet on NO_REPLY, Hermes and plain cron on empty output (--silent-token none)
    const quiet = flags['silent-token'] === 'none' ? '' : (flags['silent-token'] || 'NO_REPLY');
    const text = out.text || quiet;
    if (text) console.log(text);
    return;
  }
  usage();
}
function usage() {
  console.log('usage:\n  moneyowed check <vendor> <period> [--plan p] [--spend 6000] [--paid-in ETH] [--region us-east-1]\n  moneyowed verify <proof.json>\n  moneyowed vendors\n  moneyowed claim <check id> [--customer name] [--account id]\n  moneyowed watch add <vendor> [--plan p] [--spend 2000] [--region r]\n  moneyowed watch remove <vendor> | list | budget --run 0.05 --month 0.20\n  moneyowed watch run [--silent-token NO_REPLY] [--dry-run 1]\n  moneyowed resolve "<customer message>" [--json] [--telegraph 1]   (needs OPENROUTER_API_KEY; model tencent/hy4)\n  moneyowed prepay <vendor> --plan p [--amount 2000] [--region r] [--pay-to 0x... --chain eth|base] [--watch] [--json]   (exit 0 pay, 3 block, 4 hold)\n  moneyowed readiness [--json]   (network, spending limits, keys, balance; signs and pays nothing)\n  moneyowed bill <export.csv> [--json]   (AWS CUR, Google Cloud or Azure cost export; read locally)   (buys Telegraph evidence only when TELEGRAPH_PRIVATE_KEY is set)');
  process.exit(cmd ? 2 : 0);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
