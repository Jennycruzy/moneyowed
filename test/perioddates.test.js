import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePeriod } from '../src/miner.js';
const now = new Date('2026-12-24T12:00:00Z');
test('a week named by its first day and a single day are windows', () => {
  const w = parsePeriod('the week of 12 October 2026', now);
  assert.equal(w.start.toISOString().slice(0, 10), '2026-10-12'); assert.equal(+w.end - +w.start, 7 * 86400000);
  for (const x of ['11 August 2026', 'August 11, 2026', '2026-08-11']) { const d = parsePeriod(x, now); assert.equal(d.start.toISOString(), '2026-08-11T00:00:00.000Z'); assert.equal(+d.end - +d.start, 86400000); }
  assert.throws(() => parsePeriod('31 February 2026', now));
});
