import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), list = (d, re) => fs.readdirSync(path.join(root, d)).filter((f) => re.test(f));
const DOCS = ['README.md', 'RUNBOOK.md', 'SECURITY.md', 'MAINNET.md', ...list('docs', /\.md$/).map((f) => `docs/${f}`)], map = read('docs/code-map.md'), guide = read('docs/part-2-miners.md'), readme = read('README.md');
test('every source file, script and test is in the code map', () => {
  const files = [...list('src', /\.(?:js|py|json)$/), ...list('src/lib', /\.js$/).map((f) => `lib/${f}`), ...list('src/sources', /\.js$/).map((f) => `sources/${f}`)].map((f) => `../src/${f}`).concat(list('scripts', /\.m?js$/).map((f) => `../scripts/${f}`), list('test', /\.test\.js$/).map((f) => `../test/${f}`));
  assert.deepEqual(files.filter((f) => !map.includes(`(${f})`)), []);
});
test('every address the server answers is in the code map or the miners\' guide', () => {
  const s = read('src/server.js'), all = new Set([...s.matchAll(/p === '(\/[^']+)'/g), ...s.matchAll(/'(\/miner[\w./-]*)'/g)].map((m) => m[1]).filter((r) => !r.endsWith('/') && !/favicon|static|extension\.zip/.test(r)));
  assert.deepEqual([...all].filter((r) => !map.includes(`\`${r}\``) && !guide.includes(`\`${r}\``)), []);
});
test('every registered miner is in the README and the guide, with its definition and record', () => {
  for (const f of list('miner', /^registration-.+\.json$/)) { const r = JSON.parse(read(`miner/${f}`)); for (const [name, d] of [['README', readme], ['guide', guide]]) assert.ok(d.includes(`| ${r.registration_id} \`${r.slug}\``), `${r.registration_id} is not in the ${name}`); assert.ok(guide.includes(`../miner/${f}`) && guide.includes(`../miner/${r.slug}.yaml`) && guide.includes(`\`${r.intent}\``), f); assert.ok(readme.includes(`**${r.registration_id}**`), `${r.registration_id} is not in the list at the top`); }
});
test('no link inside the documents is broken', () => {
  const slug = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}\- _]/gu, '').trim().replace(/ /g, '-'), ids = (t) => new Set([...[...t.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#+ (.+)$/gm)].map((m) => slug(m[1])), ...[...t.matchAll(/id="([^"]+)"/g)].map((m) => m[1])]), bad = [];
  for (const f of DOCS) for (const [, l] of read(f).matchAll(/\]\(([^)\s]+)\)/g)) { if (/^(?:https?|mailto):/.test(l)) continue; const [p, h] = l.split('#'), full = p ? path.join(root, path.dirname(f), p) : path.join(root, f); if (!fs.existsSync(full)) bad.push(`${f}: ${l}`); else if (h && /\.md$/.test(full) && !ids(fs.readFileSync(full, 'utf8')).has(h)) bad.push(`${f}: ${l}`); }
  assert.deepEqual(bad, []);
});
