// `moneyowed readiness`: is this setup safe to spend money? Each check is ok, WARN or FAIL, with the fix.
// It asks the Telegraph node one question without paying (the node answers 402 with its payment offers), reads the
// settings and key files, and asks a Solana RPC for the payer's USDC balance. Nothing is signed or paid.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { NETWORKS, networkInfo, paymentSettings } from './networks.js';

const DEFAULT_NODE = 'https://devnode.telegraphprotocol.com/engine';
const RPC = { testnet: 'https://api.devnet.solana.com', mainnet: 'https://api.mainnet-beta.solana.com' };
const num = (v, d) => (v === undefined || v === '' ? { value: d, isDefault: true } : { value: Number(v), isDefault: false });

function offerPrice(a) {
  if (a.scheme === 'escrow') { const m = String(a.extra?.message || '').match(/Amount: (\d+) uUSDC/); return m ? Number(m[1]) / 1e6 : NaN; }
  if (a.amount !== undefined) return Number(a.amount) / 1e6;
  const m = String(a.price || '').match(/\$?([\d.]+)/); return m ? Number(m[1]) : NaN;
}

export async function readiness({ env = process.env, fetchImpl = fetch, cwd = process.cwd(), home = env.MONEYOWED_HOME || path.join(env.HOME || '', '.moneyowed'), solanaAddress = null } = {}) {
  const out = [];
  const add = (level, name, detail, fix) => out.push({ level, name, detail, ...(fix && { fix }) });
  const pay = paymentSettings(env);

  // 1. which money this setup spends
  if (!pay.modeValid) add('FAIL', 'Network setting', `MONEYOWED_NETWORK="${env.MONEYOWED_NETWORK}" is neither testnet nor mainnet`, 'set MONEYOWED_NETWORK=testnet or MONEYOWED_NETWORK=mainnet');
  else add('ok', 'Network setting', `pays on ${pay.mode} only${env.MONEYOWED_NETWORK ? '' : ' (default)'}; offers on any other network are refused before signing`);

  // 2. spending limits
  const perUser = num(env.LIMIT_PER_USER_USD, 0.2), daily = num(env.LIMIT_DAILY_USD, 3), agentDay = num(env.MONEYOWED_TELEGRAPH_DAY_USD, 0.1);
  const lim = [['per answer', { value: pay.maxAskUsd, isDefault: env.MONEYOWED_MAX_ASK_USD === undefined }, 'MONEYOWED_MAX_ASK_USD'], ['per visitor per day', perUser, 'LIMIT_PER_USER_USD'], ['whole service per day', daily, 'LIMIT_DAILY_USD'], ['agent tools per day', agentDay, 'MONEYOWED_TELEGRAPH_DAY_USD']];
  const bad = lim.filter(([, v]) => !Number.isFinite(v.value) || v.value <= 0);
  const text = lim.map(([n, v]) => `$${Number(v.value).toFixed(2)} ${n}${v.isDefault ? ' (default)' : ''}`).join(', ');
  if (bad.length) add('FAIL', 'Spending limits', `not a positive number: ${bad.map(([, , k]) => k).join(', ')}`, 'set each to a dollar amount above 0');
  else if (pay.maxAskUsd > perUser.value || perUser.value > daily.value) add('FAIL', 'Spending limits', `${text}: each limit must fit inside the next (per answer <= per visitor <= whole service)`, 'lower MONEYOWED_MAX_ASK_USD or LIMIT_PER_USER_USD, or raise LIMIT_DAILY_USD');
  else if (pay.mode === 'mainnet' && lim.some(([, v]) => v.isDefault)) add('WARN', 'Spending limits', `${text}. On mainnet, set every limit yourself rather than run on defaults`, `set ${lim.filter(([, v]) => v.isDefault).map(([, , k]) => k).join(', ')}`);
  else add('ok', 'Spending limits', text);

  // 3. what the Telegraph node offers today
  const node = env.TELEGRAPH_NODE || DEFAULT_NODE;
  let offers = [];
  try {
    const r = await fetchImpl(`${node}/v1/ask`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'readiness check: list payment offers' }), signal: AbortSignal.timeout(20000) });
    if (r.status !== 402) add('FAIL', 'Telegraph node', `${node} answered HTTP ${r.status}, not a payment request`, 'check TELEGRAPH_NODE');
    else {
      offers = ((await r.json()).accepts || []).map((a) => ({ scheme: a.scheme, network: a.network, ...networkInfo(a.network), price: offerPrice(a) }));
      add('ok', 'Telegraph node', `${node} offers: ${offers.map((o) => `${o.name} (${o.scheme}, ${o.kind})`).join('; ') || 'nothing'}`);
    }
  } catch (e) { add('FAIL', 'Telegraph node', `${node} did not answer: ${e.message}`, 'check the network, or TELEGRAPH_NODE'); }
  if (offers.length) {
    const usable = offers.filter((o) => o.kind === pay.mode);
    if (!usable.length) add('FAIL', 'Payment network', `Telegraph offers no ${pay.mode} payment today (only ${[...new Set(offers.map((o) => o.kind))].join(', ')})`, pay.mode === 'mainnet' ? 'stay on MONEYOWED_NETWORK=testnet until Telegraph offers a mainnet payment; nothing else needs to change' : 'check TELEGRAPH_NODE');
    else add('ok', 'Payment network', `${usable.map((o) => o.name).join(', ')} can be paid on ${pay.mode}`);
    const dear = usable.filter((o) => !(o.price <= pay.maxAskUsd));
    if (usable.length && dear.length === usable.length) add('FAIL', 'Price per answer', `every ${pay.mode} offer costs more than the $${pay.maxAskUsd.toFixed(2)} limit (${dear.map((o) => `$${o.price}`).join(', ')})`, 'raise MONEYOWED_MAX_ASK_USD only if that price is expected');
    else if (usable.length) add('ok', 'Price per answer', `${usable.map((o) => `$${Number(o.price).toFixed(2)} on ${o.name}`).join(', ')}; limit $${pay.maxAskUsd.toFixed(2)}`);
  }

  // 4. keys
  const evmKey = env.TELEGRAPH_PRIVATE_KEY;
  if (!evmKey) add('WARN', 'Telegraph key', 'TELEGRAPH_PRIVATE_KEY is not set: checks run on the vendor records alone, without second opinions from Telegraph', 'set it to buy second opinions');
  else if (!/^0x[0-9a-fA-F]{64}$/.test(evmKey.trim())) add('FAIL', 'Telegraph key', 'TELEGRAPH_PRIVATE_KEY is not a 0x-prefixed 32-byte hex key', 'fix the key');
  else { const { privateKeyToAccount } = await import('viem/accounts'); add('ok', 'Telegraph key', `escrow wallet ${privateKeyToAccount(evmKey.trim()).address}`); }
  const payList = String(env.TELEGRAPH_PAY || '').toLowerCase().split(',').map((x) => x.trim());
  const solOn = payList.includes('solana'), baseOn = payList.includes('base');
  let solAddr = solanaAddress;
  if (solOn && !env.SOLANA_PRIVATE_KEY) add('FAIL', 'Solana key', 'TELEGRAPH_PAY includes solana but SOLANA_PRIVATE_KEY is not set', 'set SOLANA_PRIVATE_KEY, or remove solana from TELEGRAPH_PAY');
  else if (solOn && !solAddr) {
    try { const { solanaPayer } = await import('./solanapay.js'); solAddr = (await solanaPayer(env.SOLANA_PRIVATE_KEY)).address; add('ok', 'Solana key', `payer ${solAddr}`); }
    catch (e) { add('FAIL', 'Solana key', `SOLANA_PRIVATE_KEY does not decode: ${e.message}`, 'use the base58 secret key of the payer wallet'); }
  } else if (solOn) add('ok', 'Solana key', `payer ${solAddr}`);

  let baseAddr = null;
  const baseKey = env.BASE_PRIVATE_KEY || env.TELEGRAPH_PRIVATE_KEY;
  if (baseOn && !baseKey) add('FAIL', 'Base key', 'TELEGRAPH_PAY includes base but neither BASE_PRIVATE_KEY nor TELEGRAPH_PRIVATE_KEY is set', 'set BASE_PRIVATE_KEY');
  else if (baseOn && !/^0x[0-9a-fA-F]{64}$/.test(baseKey.trim())) add('FAIL', 'Base key', 'the Base key is not a 0x-prefixed 32-byte hex key', 'fix BASE_PRIVATE_KEY');
  else if (baseOn) { const { privateKeyToAccount } = await import('viem/accounts'); baseAddr = privateKeyToAccount(baseKey.trim()).address; add('ok', 'Base key', `payer ${baseAddr}${env.BASE_PRIVATE_KEY ? '' : ' (the escrow key)'}`); }

  // 5. key files: private to this user and never in git
  for (const f of [path.join(cwd, '.env'), path.join(home, '.env')]) {
    if (!fs.existsSync(f)) continue;
    const mode = fs.statSync(f).mode & 0o777;
    if (mode & 0o077) add('WARN', 'Key file', `${f} can be read by other users (mode ${mode.toString(8)})`, `chmod 600 ${f}`);
    else add('ok', 'Key file', `${f} is private (mode ${mode.toString(8)})`);
    try { execFileSync('git', ['ls-files', '--error-unmatch', path.basename(f)], { cwd: path.dirname(f), stdio: 'ignore' }); add('FAIL', 'Key file', `${f} is tracked by git`, `git rm --cached ${path.basename(f)} and rotate the keys in it`); } catch { /* not tracked, or not a repository */ }
  }

  // 6. the Solana payer has money for answers
  const solOffer = offers.find((o) => o.network?.startsWith('solana:') && o.kind === pay.mode);
  if (solOn && solAddr && solOffer) {
    const rpc = env.SOLANA_RPC || RPC[pay.mode];
    try {
      const r = await fetchImpl(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTokenAccountsByOwner', params: [solAddr, { mint: env.SOLANA_USDC_MINT || (pay.mode === 'mainnet' ? 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' : '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU') }, { encoding: 'jsonParsed' }] }) });
      const j = await r.json();
      const usdc = (j.result?.value || []).reduce((s, a) => s + Number(a.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0), 0);
      const asks = Math.floor(usdc / (solOffer.price || 0.01));
      if (asks < 20) add('WARN', 'Solana balance', `${usdc} USDC: about ${asks} answers left`, pay.mode === 'mainnet' ? 'top up the payer wallet' : 'top up from faucet.circle.com (Solana devnet)');
      else add('ok', 'Solana balance', `${usdc} USDC: about ${asks} answers at $${Number(solOffer.price).toFixed(2)}`);
    } catch (e) { add('WARN', 'Solana balance', `could not read the balance: ${e.message}`, 'set SOLANA_RPC'); }
  }

  const baseOffer = offers.find((o) => (o.network === 'eip155:84532' || o.network === 'eip155:8453') && o.scheme === 'exact' && o.kind === pay.mode);
  if (baseOn && baseAddr && baseOffer) {
    const rpc = env.BASE_RPC || (pay.mode === 'mainnet' ? 'https://mainnet.base.org' : 'https://sepolia.base.org');
    const usdcAddr = pay.mode === 'mainnet' ? '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' : '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
    try {
      const r = await fetchImpl(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: usdcAddr, data: '0x70a08231' + baseAddr.slice(2).toLowerCase().padStart(64, '0') }, 'latest'] }) });
      const usdc = Number(BigInt((await r.json()).result || '0x0')) / 1e6;
      const asks = Math.floor(usdc / (baseOffer.price || 0.01));
      if (asks < 20) add('WARN', 'Base balance', `${usdc} USDC: about ${asks} answers left`, pay.mode === 'mainnet' ? 'top up the payer wallet' : 'top up from faucet.circle.com (Base Sepolia)');
      else add('ok', 'Base balance', `${usdc} USDC: about ${asks} answers at $${Number(baseOffer.price).toFixed(2)}`);
    } catch (e) { add('WARN', 'Base balance', `could not read the balance: ${e.message}`, 'set BASE_RPC'); }
  }

  // 7. the proof stamp: the stamping wallet pays Solana's fee in SOL
  const { stampSettings } = await import('./stamp.js');
  const stampCfg = stampSettings(env);
  if (stampCfg.on) {
    try {
      const { createKeyPairSignerFromBytes } = await import('@solana/kit');
      const { base58 } = await import('@scure/base');
      const who = (await createKeyPairSignerFromBytes(base58.decode(stampCfg.secret.trim()))).address;
      const r = await fetchImpl(stampCfg.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [who] }) });
      const sol = Number((await r.json()).result?.value || 0) / 1e9;
      const stamps = Math.floor(sol / 0.000005);
      if (stamps < 200) add('WARN', 'Proof stamps', `stamping wallet ${who} has ${sol} SOL: about ${stamps} stamps on Solana ${stampCfg.cluster}`, stampCfg.cluster === 'devnet' ? 'send devnet SOL from faucet.solana.com' : 'send SOL to the stamping wallet');
      else add('ok', 'Proof stamps', `stamping wallet ${who}: ${sol} SOL, about ${stamps} stamps on Solana ${stampCfg.cluster}`);
    } catch (e) { add('WARN', 'Proof stamps', `could not read the stamping wallet: ${e.message}`, 'check SOLANA_STAMP_KEY and SOLANA_RPC'); }
  }

  const fails = out.filter((c) => c.level === 'FAIL').length, warns = out.filter((c) => c.level === 'WARN').length;
  return { mode: pay.mode, ok: fails === 0, fails, warns, checks: out, known_networks: Object.keys(NETWORKS) };
}
