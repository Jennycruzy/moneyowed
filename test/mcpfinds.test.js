// Faults found on 1 January 2027 by asking each miner through the Telegraph MCP
import test from 'node:test'; import assert from 'node:assert/strict';
import { answerCert } from '../src/dnscert.js'; import { answerCardRisk } from '../src/cardrisk.js'; import { answerInvoice } from '../src/invoicematch.js';
const cert = async (q) => { let asked; await answerCert(q, { shake: async (h) => { asked = h; throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); } }); return asked; };
test('the certificate read is the one of the full name in the question', async () => {
  assert.equal(await cert({ host: 'badssl.com', question: 'Is revoked.badssl.com certificate valid?' }), 'revoked.badssl.com');
  assert.equal(await cert({ host: 'badssl.com', question: 'Is the badssl.com certificate valid?' }), 'badssl.com');
  assert.equal(await cert({ host: 'badssl.com', question: 'Compare badssl.com with revoked.badssl.com' }), 'badssl.com');
  assert.equal(await cert({ host: 'badssl.com' }), 'badssl.com');
  assert.equal(await cert({ host: 'badssl.com:8443', question: 'Is it valid?' }), 'badssl.com');
});
test('the price of the goods is not the number of attempts', async () => {
  const r = await answerCardRisk({ question: 'card payment of USD 900 for gift cards, 6 attempts in 10 minutes, new customer, address check failed' });
  assert.ok(r.signals.includes('6 attempts in 10 minutes'), r.signals.join('; '));
  for (const t of ['6 attempts in 10 minutes', '6 card attempts, all within 10 minutes']) { const x = await answerCardRisk({ question: `${t} from one IP` }); assert.ok(x.signals.includes('6 attempts in 10 minutes'), t); }
});
test('an invoice and a ledger row sent as two fields are compared', async () => {
  const ask = (invoice, ledger) => answerInvoice({ invoice, ledger, question: `Invoice: ${invoice}. Ledger: ${ledger}. Do they match?` });
  const a = await ask('INV-9, USD 4,200', 'Ledger entry for INV-9: USD 4,000'); assert.equal(a.reconciled, false); assert.equal(a.discrepancy, 200);
  const b = await ask('INV-9, USD 4,200', 'Ledger entry for INV-9: USD 4,200'); assert.equal(b.reconciled, true);
});
