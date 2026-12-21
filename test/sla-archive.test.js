import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { tmpDir } from './tmpdir.js';

// The script runs from a copy of the repo with one archived page, so no real card or page is touched.
test('an archived SLA page is read from its newest copy, after a busy archive', async () => {
  const root = tmpDir('sla-archive-');
  for (const d of ['scripts', 'src', 'node_modules', 'package.json']) fs.symlinkSync(path.resolve(d), path.join(root, d));
  fs.mkdirSync(path.join(root, 'cards')); fs.mkdirSync(path.join(root, 'data', 'sla'), { recursive: true });
  fs.writeFileSync(path.join(root, 'cards', '_sources.json'), JSON.stringify({ 'x.txt': { url: 'https://vendor.example/sla', kind: 'html', via: 'archive' } }));
  const asked = [];
  const server = http.createServer((req, res) => {
    asked.push(req.url);
    if (asked.length === 1) { res.writeHead(429); return res.end(); }
    if (asked.length === 3) { res.writeHead(503); return res.end(); }
    if (asked.length === 4) { res.writeHead(404); return res.end(); }
    res.end(req.url.startsWith('/cdx/') ? '20260616152331\n' : `<p>${'Uptime promise. '.repeat(200)}</p>`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, MONEYOWED_DATA: path.join(root, 'data'), MONEYOWED_CARDS: path.join(root, 'cards'), MONEYOWED_ARCHIVE: `http://127.0.0.1:${server.address().port}`, MONEYOWED_ARCHIVE_WAITS: '1,1' };
  const run = async () => {
  const p = spawn(process.execPath, ['--preserve-symlinks', '--preserve-symlinks-main', path.join(root, 'scripts', 'sla-sync.js'), '--check'], { env, cwd: root });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  return { code: await new Promise((r) => p.on('close', r)), out };
  };
  const { code, out } = await run();
  assert.equal(code, 0, out);
  assert.match(out, /copy of 2026-06-16/);
  assert.match(out, /0 unread today, 0 failed/);
  assert.match(asked.at(-1), /^\/web\/20260616152331id_\/https:\/\/vendor\.example\/sla/);
  assert.match(fs.readFileSync(path.join(root, 'data', 'sla', 'x.txt'), 'utf8'), /Uptime promise/);
  // the next night the same copy is not downloaded again, and the page still counts as read
  const before = asked.length;
  const next = await run();
  server.close();
  assert.equal(next.code, 0, next.out);
  assert.match(next.out, /nothing newer than the copy we read, 2026-06-16/);
  assert.match(next.out, /0 changed, 0 unread today, 0 failed/);
  assert.equal(asked.length, before + 1);
});
