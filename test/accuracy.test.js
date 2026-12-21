import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpDir } from './tmpdir.js';

const data = tmpDir('moneyowed-accuracy-');
process.env.MONEYOWED_DATA = data;
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
delete process.env.TELEGRAPH_PRIVATE_KEY;
const { default: server } = await import('../src/server.js');
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const base = `http://127.0.0.1:${process.env.PORT}`;
after(() => server.close());

test('the evidence page shows the newest accuracy run, including a failed one', async () => {
  assert.equal((await fetch(`${base}/miner/accuracy.json`)).status, 404);
  assert.doesNotMatch(await (await fetch(`${base}/evidence`)).text(), /Daily accuracy check/);
  const runs = [{ run_at: '2026-12-21T06:23:00.000Z', pass: 15, total: 17, rows: [] }, { run_at: '2026-12-20T06:23:00.000Z', pass: 17, total: 17, rows: [] }];
  fs.writeFileSync(path.join(data, 'miner-accuracy.json'), JSON.stringify({ runs }));
  assert.deepEqual((await (await fetch(`${base}/miner/accuracy.json`)).json()).runs, runs);
  assert.match(await (await fetch(`${base}/evidence`)).text(), /Daily accuracy check<\/dt><dd>15 of 17 answers/);
});
