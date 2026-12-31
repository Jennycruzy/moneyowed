// One run of the public check log: asks every Part 2 miner one question and appends the result.
// Usage: node scripts/unit-check.mjs [base=https://moneyowed.38-49-216-59.sslip.io] [file=data/checks/log.jsonl]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runChecks, appendRun } from '../src/unitchecks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.argv[2] || 'https://moneyowed.38-49-216-59.sslip.io').replace(/\/$/, ''), file = path.resolve(process.argv[3] || path.join(ROOT, 'data', 'checks', 'log.jsonl'));
const run = await runChecks(base); appendRun(file, run);
const v = Object.values(run.r); console.log(`${run.at} ${v.filter((x) => x[2]).length} of ${v.length} answered, slowest ${Math.max(...v.map((x) => x[1]))} ms -> ${file}`);
