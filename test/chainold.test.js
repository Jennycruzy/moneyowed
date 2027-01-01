import test from 'node:test';
import assert from 'node:assert/strict';
import { answerTx, answerTransfer, answerBalance, gasSum, nonceWait } from '../src/chain.js';
import { answerRisk, pointsSum } from '../src/payrisk.js';

const H = `0x${'ab'.repeat(32)}`, A = `0x${'1'.repeat(40)}`, B = `0x${'2'.repeat(40)}`;
// a node for each address: f(method, params, url) gives the result, or throws for an error
const net = (f) => async (url, o) => { const q = JSON.parse(o.body), one = (c) => { try { return { id: c.id, result: f(c.method, c.params, url) }; } catch (e) { return { id: c.id, error: { message: e.message } }; } }; return { ok: true, json: async () => (Array.isArray(q) ? q.map(one) : one(q)) }; };
const tx = { from: A, to: B, value: '0xde0b6b3a7640000', blockNumber: '0x64', nonce: '0x7', gasPrice: '0x3b9aca00' }, rc = { status: '0x1', gasUsed: '0x5208', blockNumber: '0x64', effectiveGasPrice: '0x3b9aca00', logs: [] };
const chain = (receipt) => net((m, p, url) => (m === 'eth_getTransactionByHash' ? tx : m === 'eth_getTransactionReceipt' ? receipt(url) : m === 'eth_blockNumber' ? '0xc8' : { timestamp: '0x65920080' }));
test('a mined payment whose receipt one node has dropped is never called unpaid', async () => {
  const q = { question: `Was ${H} on Ethereum confirmed? Give the nonce. Count confirmations at block 1,000.`.replace('block 1,000', 'block 1000') }, other = chain((u) => (/cloudflare/.test(u) ? rc : null)), none = chain(() => null);
  const a = await answerTx(q, { fetcher: other }); assert.equal(a.status, 'confirmed'); assert.match(a.answer, /^CONFIRMED, SUCCESS.*Nonce of the sender: 7\..*At block 1,000 it had 901 confirmations/);
  const b = await answerTx(q, { fetcher: none }); assert.equal(b.status, 'mined'); assert.match(b.answer, /^MINED on Ethereum.*not known here/); assert.doesNotMatch(b.answer, /NOT PAID|PENDING/);
  const c = await answerTransfer({ question: `Did 1 ETH arrive in ${H} on Ethereum?` }, { fetcher: none }); assert.equal(c.status, 'outcome_unread'); assert.equal(c.verified, null);
  assert.equal((await answerTransfer({ question: `Did 1 ETH arrive in ${H} on Ethereum?` }, { fetcher: other })).verified, true);
});
test('an old balance needs two nodes that agree', async () => {
  const q = { question: `ETH balance of ${A} at Ethereum block 5000?` }, two = net((m, p, u) => { if (m === 'eth_getBalance') { if (p[1] === 'latest') return '0x0'; if (/publicnode|drpc/.test(u)) throw new Error('archive'); return /cloudflare/.test(u) ? '0x0' : '0xde0b6b3a7640000'; } return m === 'eth_getCode' ? '0x' : '0x5'; });
  assert.match((await answerBalance(q, { fetcher: two })).answer, /^1 ETH on Ethereum is held by \S+ at block 5,000\./);
  const one = net((m, p, u) => { if (m === 'eth_getBalance' && p[1] !== 'latest' && !/cloudflare/.test(u)) throw new Error('archive'); return m === 'eth_getCode' ? '0x' : '0x0'; });
  assert.match((await answerBalance(q, { fetcher: one })).answer, /IS NOT READ HERE; this is the balance now/);
});
test('a fee from gas and price, a stuck nonce, and networks that are not read', async () => {
  assert.match(gasSum('gas_used=65000, effective_gas_price=10 gwei, status=success'), /^THE FEE IS 0\.00065 ETH/); assert.match(nonceWait('nonce 12 is stuck behind nonce 9'), /^NONCE 12 CANNOT CONFIRM UNTIL NONCE 9/); assert.equal(nonceWait('What is a nonce?'), null);
  assert.match((await answerTransfer({ question: 'Did it arrive?', tx_hash: 'ab'.repeat(32), chain: 'TON mainnet' })).answer, /^NOT LOOKED UP: TON/);
});
test('payment risk reads the facts sent beside the question', async () => {
  const r = (question, subject) => answerRisk({ question, subject }); assert.match((await r('Score this session.', 'Login from a new country via VPN, password reset 10 minutes before, then a try to withdraw the full balance.')).risk_level, /HIGH|CRITICAL/);
  assert.equal((await r('A staff member signs in on a managed laptop; MFA passed with a hardware key, usual working hours.')).risk_level, 'LOW'); assert.equal((await r('Evaluate this newly created seller account')).risk_level, 'MEDIUM');
  assert.match((await r("Six 'item not received' chargebacks from one buyer on 6 delivered photo-verified orders. Class?")).answer, /^HIGH RISK: FIRST-PARTY/); assert.match((await r('Billing country US, IP address in Nigeria, card issued in Canada, shipping to a freight forwarder. Risk?')).risk_level, /HIGH|CRITICAL/);
  const p = pointsSum('A VPN adds 40 points and a false address adds 20 points. A video check halves the total. The line is 50 points.'); assert.equal(p.v, 30); assert.equal(p.over, false);
});
