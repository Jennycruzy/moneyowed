import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runChecks, appendRun, readRuns, summary } from '../src/unitchecks.js';

const M = [{ id: 1, slug: 'a', name: 'A', path: 'a', examples: [['x', 'Is it up?']] }, { id: 2, slug: 'b', name: 'B', path: 'b', examples: [['x', 'Is it listed?']] }];

test('a run asks each miner its first example and keeps status, time and whether an answer came', async () => {
  const seen = [], fetcher = async (u) => { seen.push(u); return /\/miner\/a\?/.test(u) ? { status: 200, json: async () => ({ answer: 'YES: it is up, read just now.' }) } : { status: 502, json: async () => { throw new Error('not json'); } }; };
  const run = await runChecks('https://h', { fetcher, miners: M, now: () => new Date('2026-12-31T16:00:00Z') });
  assert.equal(run.at, '2026-12-31T16:00:00Z'); assert.equal(seen[0], 'https://h/miner/a?question=Is%20it%20up%3F');
  assert.deepEqual([run.r[1][0], run.r[1][2]], [200, 1]); assert.deepEqual([run.r[2][0], run.r[2][2]], [502, 0]);
  // a reply of 200 with no answer in it is not counted as answered; no reply at all is status 0
  const empty = await runChecks('https://h', { fetcher: async () => ({ status: 200, json: async () => ({}) }), miners: M }); assert.equal(empty.r[1][2], 0);
  const dead = await runChecks('https://h', { fetcher: async () => { throw new Error('refused'); }, miners: M }); assert.deepEqual([dead.r[1][0], dead.r[1][2]], [0, 0]);
});
test('the log keeps the newest runs, and the summary shows every miss', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-checks-')), file = path.join(dir, 'c', 'log.jsonl');
  try {
    for (let i = 0; i < 5; i++) appendRun(file, { at: `2026-12-31T16:${i}0:00Z`, r: { 1: [200, 100 + i * 10, 1], 2: i === 3 ? [502, 30, 0] : [200, 40, 1] } }, 4);
    const runs = readRuns(file); assert.equal(runs.length, 4); assert.equal(runs[0].at, '2026-12-31T16:10:00Z');
    const s = summary(runs, M); assert.equal(s.runs, 4); assert.equal(s.checks, 8); assert.equal(s.answered, 7); assert.equal(s.answered_pct, 87.5); assert.equal(s.runs_with_a_miss, 1);
    assert.equal(s.units[0].median_ms, 125); assert.equal(s.units[0].slowest_ms, 140);
    assert.deepEqual(s.units[1].misses, [{ at: '2026-12-31T16:30:00Z', status: 502, ms: 30 }]); assert.equal(s.units[1].answered_pct, 75);
    assert.equal(summary([], M).runs, 0); assert.deepEqual(readRuns(path.join(dir, 'none.jsonl')), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
