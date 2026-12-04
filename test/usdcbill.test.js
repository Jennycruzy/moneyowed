import test from 'node:test';
import assert from 'node:assert/strict';
import { readUsdcPayment, usdcQuote } from '../src/usdcbill.js';
import { applyCoin } from '../src/argus.js';
import { draftClaim } from '../src/claim.js';

const env = { MONEYOWED_NETWORK: 'testnet' };
const rpc = (answers) => async (url, init) => { const { method } = JSON.parse(init.body); return { json: async () => ({ result: answers[method] }) }; };
const pad = (a) => `0x${'0'.repeat(24)}${a.slice(2)}`;
const PAYER = '0x2d87b538e3bed8c9c44df502b3a816d76da09a31', VENDOR = '0xc0a3fb6d3f1f4b54617d29ffbda4663af5f96e2e';
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const H = `0x${'ab'.repeat(32)}`;

test('a Base payment: the USDC transfer gives amount, payer, vendor and time', async () => {
  const fetchImpl = rpc({
    eth_getTransactionReceipt: { status: '0x1', blockNumber: '0x10', logs: [
      { address: '0x036cbd53842c5426634e7929541ec2318f3dcf7e', topics: ['0x98de503528ee59b575ef0c0a2576a82497bfc029a5685b209e9ec333479b10a5', pad(PAYER)], data: '0x' },
      { address: '0x036cbd53842c5426634e7929541ec2318f3dcf7e', topics: [TRANSFER, pad(PAYER), pad(VENDOR)], data: '0x' + (2000n * 1000000n).toString(16).padStart(64, '0') },
      { address: '0x1111111111111111111111111111111111111111', topics: [TRANSFER, pad(PAYER), pad(VENDOR)], data: '0x' + (9n ** 20n).toString(16) },
    ] },
    eth_getBlockByNumber: { timestamp: '0x' + (1764547200).toString(16) },
  });
  const p = await readUsdcPayment({ chain: 'base', tx: H, env, fetchImpl });
  assert.equal(p.amount, 2000); assert.equal(p.from, PAYER); assert.equal(p.to, VENDOR);
  assert.equal(p.block_time, '2025-12-01T00:00:00.000Z'); assert.equal(p.chain_name, 'Base Sepolia');
  assert.equal(p.url, `https://sepolia.basescan.org/tx/${H}`);
});

test('a Solana payment: read from the USDC balances before and after', async () => {
  const mint = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
  const fetchImpl = rpc({ getTransaction: { blockTime: 1764547200, meta: { err: null,
    preTokenBalances: [{ mint, owner: 'Payer111', uiTokenAmount: { amount: '5000000000' } }, { mint, owner: 'Vendor111', uiTokenAmount: { amount: '0' } }, { mint: 'Other', owner: 'Payer111', uiTokenAmount: { amount: '9' } }],
    postTokenBalances: [{ mint, owner: 'Payer111', uiTokenAmount: { amount: '3500000000' } }, { mint, owner: 'Vendor111', uiTokenAmount: { amount: '1500000000' } }] } } });
  const p = await readUsdcPayment({ chain: 'solana', tx: '4G8weNKqoUACp8oQB4d7EYauCkLtzgshsvnFDARm6mvWV4BE3Nv7cL2ZxTKmg7cVcPA5NWF5SjJxWhV3EqxqTo3d', env, fetchImpl });
  assert.equal(p.amount, 1500); assert.equal(p.from, 'Payer111'); assert.equal(p.to, 'Vendor111');
  assert.match(p.url, /\?cluster=devnet$/);
});

test('what is not a USDC payment is refused with the reason', async () => {
  await assert.rejects(readUsdcPayment({ chain: 'dogecoin', tx: H, env }), /base, ethereum or solana/);
  await assert.rejects(readUsdcPayment({ chain: 'base', tx: '0x12', env }), /not a Base Sepolia transaction hash/);
  await assert.rejects(readUsdcPayment({ chain: 'base', tx: H, env, fetchImpl: rpc({ eth_getTransactionReceipt: null }) }), /not found/);
  await assert.rejects(readUsdcPayment({ chain: 'base', tx: H, env, fetchImpl: rpc({ eth_getTransactionReceipt: { status: '0x0', logs: [] } }) }), /failed on chain/);
  await assert.rejects(readUsdcPayment({ chain: 'base', tx: H, env, fetchImpl: rpc({ eth_getTransactionReceipt: { status: '0x1', logs: [] } }) }), /no USDC transfer/);
  await assert.rejects(readUsdcPayment({ chain: 'solana', tx: 'short', env }), /not a Solana transaction signature/);
  const p = await readUsdcPayment({ chain: 'base', tx: H, env: { MONEYOWED_NETWORK: 'mainnet' }, fetchImpl: async (url, init) => { assert.equal(url, 'https://mainnet.base.org'); return rpc({ eth_getTransactionReceipt: { status: '0x1', blockNumber: '0x1', logs: [{ address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', topics: [TRANSFER, pad(PAYER), pad(VENDOR)], data: '0x' + (1000000n).toString(16) }] }, eth_getBlockByNumber: { timestamp: '0x1' } })(url, init); } });
  assert.equal(p.amount, 1); assert.equal(p.chain_name, 'Base');
});

test('the claim asks for the credit in USDC, back to the wallet that paid, with the transaction', () => {
  const r = { code: 'OWED', vendor: 'bitbucket', vendor_name: 'Bitbucket', plan_label: 'Bitbucket Premium', period: '2026-11', period_start: '2026-11-01T00:00:00Z', period_end: '2026-12-01T00:00:00Z',
    regions: [], card: { sla_url: 'https://www.atlassian.com/legal/sla' }, claim: { channel: 'Ticket at support.atlassian.com' }, owed_services: ['Bitbucket'], deadline: '2026-12-16T00:00:00Z', deadline_rule: '15 days after the period ends', last_day: '2026-12-15',
    services: [{ service: 'Bitbucket', uptime_pct: 99.3618, threshold_pct: 99.9, covered_minutes: 275.7, allowed_minutes: 43.2, credit_pct: 10, fee: 2000, credit_usd: 200, quotes: { threshold: 'Premium 99.9%', tiers: '10%' }, incidents: [] }], credit_usd_total: 200 };
  const payment = { chain_name: 'Base', url: `https://basescan.org/tx/${H}`, from: PAYER, to: VENDOR, amount: 2000, block_time: '2026-11-03T10:00:00.000Z' };
  applyCoin(r, { symbol: 'USDC', amount: 2000, quote: usdcQuote(payment) });
  const d = draftClaim(r);
  assert.match(d.body, /Credit tier: 10% = 200 USDC on fees of 2,000 USDC\./);
  assert.match(d.body, /Total credit requested: 200 USDC, in the currency we paid in\./);
  assert.match(d.body, new RegExp(`We paid this bill in USDC on Base \\(transaction https://basescan.org/tx/${H}, from ${PAYER}\\)\\. Please return the credit in USDC to that wallet`));
  assert.doesNotMatch(d.body, /Total credit requested: \$/);
});

test('a claim from a pasted order form cites the order form, not a public SLA', () => {
  const r = { code: 'OWED', vendor: 'infura', vendor_name: 'Infura', plan_label: 'Infura order form', period: '2026-11', period_start: '2026-11-01T00:00:00Z', period_end: '2026-12-01T00:00:00Z', regions: [],
    card: { sla_url: null, byo: true }, claim: { channel: 'email to support' }, owed_services: ['Infura Solana'], deadline: '2026-12-31T00:00:00Z', deadline_rule: '30 days after the period ends', last_day: '2026-12-30',
    services: [{ service: 'Infura Solana', uptime_pct: 99.5, threshold_pct: 99.9, covered_minutes: 216, allowed_minutes: 43.2, credit_pct: 10, fee: 4000, credit_usd: 400, quotes: { threshold: 'at least 99.9%', tiers: '10%' }, incidents: [] }], credit_usd_total: 400 };
  const d = draftClaim(r);
  assert.match(d.body, /under the service levels in our order form for Infura order form/);
  assert.doesNotMatch(d.body, /null/);
});

test('a chain that cannot be reached gives a plain reason, never a server error', async () => {
  const H2 = `0x${'cd'.repeat(32)}`;
  const down = [
    async () => { throw new TypeError('fetch failed'); },
    async () => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); },
    async () => ({ json: async () => { throw new SyntaxError('Unexpected token <'); } }),
  ];
  for (const fetchImpl of down) {
    await assert.rejects(readUsdcPayment({ chain: 'base', tx: H2, env, fetchImpl }), (e) => e.code === 'BAD_INPUT' && /Base Sepolia could not be reached .* try again/.test(e.message));
  }
  await assert.rejects(readUsdcPayment({ chain: 'base', tx: H2, env, fetchImpl: async () => ({ json: async () => ({ error: { message: 'rate limited' } }) }) }), (e) => e.code === 'BAD_INPUT' && /rate limited/.test(e.message));
});
