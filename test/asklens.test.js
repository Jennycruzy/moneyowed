import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { askLensUrl, askLensWallet, linkStatus, linkLabel, LinkChecks } from '../src/asklens.js';
import { CLAIM_LINKS, claimLink, onVendorDomain } from '../src/claimlinks.js';
import { listCards } from '../src/cards.js';
import { prepayCheck, prepayText } from '../src/prepay.js';

const fakeFetch = (body, status = 200) => async () => ({ ok: status < 400, status, json: async () => body });

test('every vendor we cover has a claim address on its own domain', () => {
  for (const c of listCards()) {
    const l = claimLink(c.vendor);
    assert.ok(l, `no claim address for ${c.vendor}`);
    assert.equal(l.on_vendor_domain, true, c.vendor);
    assert.match(l.check, /^https:\/\//, c.vendor);
  }
  assert.equal(Object.keys(CLAIM_LINKS).length, listCards().length);
});

test('the domain guard refuses a lookalike', () => {
  assert.equal(onVendorDomain('https://support.atlassian.com/contact/', ['atlassian.com']), true);
  assert.equal(onVendorDomain('https://atlassian.com.claims-help.net/', ['atlassian.com']), false);
  assert.equal(onVendorDomain('https://evilatlassian.com/', ['atlassian.com']), false);
  assert.equal(onVendorDomain('mailto:support@buildkite.com', ['buildkite.com']), true);
});

test('an email claim address is checked through the website of its domain', () => {
  const l = claimLink('sanity');
  assert.equal(l.kind, 'email');
  assert.equal(l.open, 'mailto:sla.support@sanity.io');
  assert.equal(l.check, 'https://www.sanity.io/');
});

test('link verdicts: safe needs AskLens to say safe; any flag is a warning; no answers is not confirmed', () => {
  assert.equal(linkStatus({ overall: 'safe', safe: 2 }), 'safe');
  assert.equal(linkStatus({ overall: 'suspicious', suspicious: 1 }), 'warning');
  assert.equal(linkStatus({ overall: 'malicious', malicious: 2 }), 'warning');
  assert.equal(linkStatus({ overall: 'caution', answeredCount: 0 }), 'unconfirmed');
  assert.equal(linkStatus({ overall: 'unavailable' }), 'unconfirmed');
});

test('the live AskLens answer shape is read (0 of 3 answered = not confirmed, with its Telegraph hash)', async () => {
  // shape of the real answer for https://support.atlassian.com/contact/ on 3 Dec 2026
  const body = { overall: 'caution', answeredCount: 0, malicious: 0, suspicious: 0, safe: 0, unknown: 3, totalCount: 3, signalHash: '0xfc66', results: [{ miner: 'ChainSight', minerId: '6204', ok: false, verdict: 'unknown', signalHash: '0xfc66' }, { miner: 'Preflight', minerId: '20260828', ok: false, error: 'HTTP 400' }] };
  const c = await askLensUrl('https://support.atlassian.com/contact/', { fetchFn: fakeFetch(body), now: () => new Date('2026-12-03T10:00:00Z') });
  assert.equal(c.status, 'unconfirmed');
  assert.equal(c.answered, 0); assert.equal(c.asked, 3);
  assert.equal(c.signal_hash, '0xfc66');
  assert.equal(c.scanners[1].verdict, 'no answer');
  assert.match(linkLabel(c).text, /^Not checked by AskLens \(its scanners did not answer on 2026-12-03\)/);
  assert.equal(linkLabel(c).tone, 'none');
});

test('labels: safe and warning say so plainly; AskLens down is not a warning', async () => {
  const safe = await askLensUrl('https://x.com', { fetchFn: fakeFetch({ overall: 'safe', answeredCount: 2, safe: 2, totalCount: 3 }) });
  assert.match(linkLabel(safe).text, /^No scam signs found by AskLens on .* \(2 of 3 scanners on Telegraph\)\. AskLens looks for scam signs; that this is the vendor's own address comes from the vendor's SLA text\./);
  assert.doesNotMatch(linkLabel(safe).text, /\bsafe\b/);
  const bad = await askLensUrl('https://x.com', { fetchFn: fakeFetch({ overall: 'suspicious', answeredCount: 2, suspicious: 1, safe: 1, totalCount: 3 }) });
  assert.equal(linkLabel(bad).tone, 'warn');
  assert.match(linkLabel(bad).text, /Do not paste the claim there/);
  const down = await askLensUrl('https://x.com', { fetchFn: async () => { throw new Error('timeout'); } });
  assert.equal(down.status, 'unconfirmed');
  assert.equal(linkLabel(down).tone, 'none');
  assert.equal(linkLabel(null).text, 'Not checked by AskLens yet.');
});

test('link checks are kept a day and asked once at a time', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lc-')), 'linkchecks.json');
  let t = new Date('2026-12-03T00:00:00Z'); let calls = 0;
  const check = async (url, { now }) => { calls++; return { url, checked_at: now().toISOString(), status: url.endsWith('b') ? 'unconfirmed' : 'safe', safe: url.endsWith('b') ? 0 : 2, answered: url.endsWith('b') ? 0 : 2, asked: 2 }; };
  const lc = new LinkChecks({ file, check, now: () => t });
  await Promise.all([lc.refresh('https://a'), lc.refresh('https://a')]);
  assert.equal(calls, 1);
  t = new Date('2026-12-03T20:00:00Z'); await lc.refresh('https://a');
  assert.equal(calls, 1);
  t = new Date('2026-12-04T01:00:00Z'); await lc.refresh('https://a');
  assert.equal(calls, 2);
  await lc.refresh('https://b'); assert.equal(calls, 3);
  t = new Date('2026-12-04T01:30:00Z'); await lc.refresh('https://b'); assert.equal(calls, 3);
  t = new Date('2026-12-04T06:30:00Z'); await lc.refresh('https://b'); assert.equal(calls, 3); // no answer: asked again after 6 h, not sooner
  t = new Date('2026-12-04T07:01:00Z'); await lc.refresh('https://b'); assert.equal(calls, 4);
  const again = new LinkChecks({ file, check, now: () => t });
  assert.equal(again.get('https://a').status, 'safe');
});

test('wallet verdicts from AskLens', async () => {
  const bad = await askLensWallet('0x' + '1'.repeat(40), { fetchFn: fakeFetch({ overall: 'dangerous', label: 'HIGH risk', reason: 'linked to phishing', signalHash: '0xab' }) });
  assert.equal(bad.status, 'dangerous');
  const ok = await askLensWallet('0x' + '1'.repeat(40), { fetchFn: fakeFetch({ overall: 'safe', label: 'LOW risk' }) });
  assert.equal(ok.status, 'safe');
  const down = await askLensWallet('0x' + '1'.repeat(40), { fetchFn: fakeFetch({ overall: 'unavailable' }) });
  assert.equal(down.status, 'unchecked');
});

// ---------- prepay with a pay-to wallet
const NOW = new Date('2026-11-30T12:00:00Z');
const card = { vendor: 'jira', name: 'Jira', sla_url: 'https://www.atlassian.com/legal/sla', plans: [{ plan: 'premium', label: 'Jira Premium', period: 'month', services: [{ service: 'Jira', threshold_pct: 99.9, threshold_quote: 'Premium 99.9%' }] }], no_sla_plans: [] };
const met = (period) => ({ id: `id-${period}`, code: 'NOT_OWED', period, services: [{ service: 'Jira', uptime_pct: 100, threshold_pct: 99.9, covered_minutes: 0, credit_pct: 0 }] });
const WALLET = '0x' + 'a'.repeat(40);
const io = (wallet, paid = []) => ({ getJson: async () => card, postJson: async (_p, b) => met(b.period), checkWallet: async (address, { chain }) => ({ address, chain, status: wallet, label: wallet === 'dangerous' ? 'HIGH risk' : 'LOW risk', signal_hash: '0xfeed' }), pay: async (x) => { paid.push(x); return { status: 'PAID' }; } });

test('prepay: a flagged pay-to wallet blocks a vendor that kept its SLA, and nothing is paid', async () => {
  const paid = [];
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 900, pay_to: WALLET }, io('dangerous', paid), { now: NOW });
  assert.equal(r.decision, 'BLOCK');
  assert.match(r.reason, /AskLens flagged the wallet/);
  assert.equal(paid.length, 0);
  assert.match(prepayText(r), /^DO NOT PAY/);
  assert.match(prepayText(r), /AskLens: flagged, Telegraph answer 0xfeed/);
});

test('prepay: a wallet AskLens could not check holds the payment', async () => {
  const paid = [];
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 900, pay_to: WALLET }, io('unchecked', paid), { now: NOW });
  assert.equal(r.decision, 'HOLD');
  assert.equal(paid.length, 0);
});

test('prepay: a clean wallet goes ahead, with the check in the answer', async () => {
  const paid = [];
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', amount: 900, pay_to: WALLET, chain: 'base' }, io('safe', paid), { now: NOW });
  assert.equal(r.decision, 'ALLOW');
  assert.equal(r.pay_to_check.chain, 'base');
  assert.match(r.reason, /No scam signs found by AskLens on the wallet it is paid to .*A clean wallet does not prove it belongs to Jira/);
  assert.equal(paid.length, 1);
});

test('prepay: something that is not a wallet address is held, not sent to AskLens', async () => {
  let asked = false;
  const x = { ...io('safe'), checkWallet: async () => { asked = true; } };
  const r = await prepayCheck({ vendor: 'jira', plan: 'premium', pay_to: 'pay me at bitcoin-help.net' }, x, { now: NOW });
  assert.equal(r.decision, 'HOLD');
  assert.equal(asked, false);
});

test('our share of AskLens limits: 5 calls in 10 minutes, 20 a day, links and wallets together; over it nothing is sent', async () => {
  const { CallBudget } = await import('../src/asklens.js');
  let t = 0; const b = new CallBudget({ now: () => t });
  let sent = 0; const fetchFn = async () => { sent++; return { ok: true, json: async () => ({ overall: 'safe', answeredCount: 2, safe: 2, totalCount: 2 }) }; };
  for (let i = 0; i < 6; i++) await askLensUrl('https://x.com', { fetchFn, budget: b });
  assert.equal(sent, 5);
  const over = await askLensWallet('0x' + '1'.repeat(40), { fetchFn, budget: b });
  assert.equal(over.status, 'unchecked'); assert.match(over.reason, /within its share of AskLens's call limits/); assert.equal(sent, 5);
  for (let k = 1; k <= 4; k++) { t = k * 11 * 60000; for (let i = 0; i < 5; i++) await askLensUrl('https://x.com', { fetchFn, budget: b }); }
  assert.equal(sent, 20);
  t = 5 * 11 * 60000; const day = await askLensUrl('https://x.com', { fetchFn, budget: b });
  assert.equal(day.overall, 'not_asked'); assert.equal(sent, 20);
  assert.match(linkLabel(day).text, /^Not checked by AskLens \(not asked yet\)/);
  t = 25 * 3600000; await askLensUrl('https://x.com', { fetchFn, budget: b }); assert.equal(sent, 21);
});

test('a budget refusal is not saved, so the next real visitor can still get a check', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lc-')), 'linkchecks.json');
  let n = 0;
  const check = async (url, { now }) => (++n === 1 ? { url, checked_at: now().toISOString(), status: 'unconfirmed', overall: 'not_asked', answered: 0 } : { url, checked_at: now().toISOString(), status: 'safe', safe: 2, answered: 2, asked: 2 });
  const lc = new LinkChecks({ file, check, now: () => new Date('2026-12-03T00:00:00Z') });
  await lc.refresh('https://a'); assert.equal(lc.get('https://a'), null);
  await lc.refresh('https://a'); assert.equal(lc.get('https://a').status, 'safe');
});
