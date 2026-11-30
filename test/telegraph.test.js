import test from 'node:test';
import assert from 'node:assert/strict';

test('readSlaAnswer reads fields, or the figure and verdict stated in a plain-language answer', async () => {
  const { readSlaAnswer } = await import('../src/telegraph.js');
  assert.deepEqual(readSlaAnswer({ uptime_pct: 99.95, compliant: true, period: '2026-10' }), { usable: true, uptime_pct: 99.95, compliant: true, period_label: '2026-10', incidents_listed: 0 });
  const t = readSlaAnswer({ answer: 'Jira (Jira Premium): 98.97% uptime for 2026-06 against a 99.9% SLA target, so the SLA was missed. 445 minutes were counted.' });
  assert.equal(t.usable, true); assert.equal(t.uptime_pct, 98.97); assert.equal(t.compliant, false);
  assert.equal(readSlaAnswer({ answer: 'DigitalOcean: 100% uptime for 2026-10 against a 99.99% SLA target, so the SLA was met.' }).compliant, true);
  const none = readSlaAnswer({ answer: 'Not measured: no tracked public incident history for this service. No number is guessed.' });
  assert.equal(none.usable, false); assert.equal(none.uptime_pct, null); assert.equal(none.compliant, null);
  assert.equal(readSlaAnswer('GitHub: 99.3761% uptime for 2026-Q3, so the SLA was missed.').uptime_pct, 99.3761);
  assert.equal(readSlaAnswer(null).usable, false);
});
