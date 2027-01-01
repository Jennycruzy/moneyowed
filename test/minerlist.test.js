import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MINERS } from '../src/minerlist.js';

test('the miners page lists twenty-nine miners, each with a registered yaml, an endpoint the server serves and questions to start from', () => {
  assert.equal(MINERS.length, 29); assert.equal(new Set(MINERS.map((m) => m.id)).size, 29); assert.equal(new Set(MINERS.map((m) => m.path)).size, 29);
  const server = fs.readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');
  for (const m of MINERS) {
    const yaml = fs.readFileSync(new URL(`../miner/${m.slug}.yaml`, import.meta.url), 'utf8');
    assert.ok(yaml.includes(m.intent), `${m.slug}: its yaml names ${m.intent}`); assert.ok(yaml.includes(`/miner/${m.path}`), `${m.slug}: its yaml calls /miner/${m.path}`);
    assert.ok(server.includes(`/miner/${m.path}`), `${m.path} is served`);
    assert.ok(m.examples.length >= 2 && m.examples.every(([label, q]) => label.length > 2 && label.length < 40 && q.length > 10), `${m.slug}: examples`);
    assert.ok(m.what.length > 30 && m.source.length > 5);
  }
});
