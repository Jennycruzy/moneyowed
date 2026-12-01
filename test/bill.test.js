import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readBill, parseCsv, detect } from '../src/bill.js';
const f = (n) => fs.readFileSync(new URL(`./fixtures/bills/${n}`, import.meta.url), 'utf8');

test('csv: quoted fields, commas inside quotes and doubled quotes', () => {
  const r = parseCsv('a,b,c\n"1,250.00","say ""hi""",x\r\n');
  assert.deepEqual(r, [{ a: '1,250.00', b: 'say "hi"', c: 'x' }]);
});

test('google cloud billing export: spend per covered service and month, regions, the rest listed as not covered', () => {
  const b = readBill(f('gcp-billing-export.csv'));
  assert.equal(b.vendor, 'gcp');
  assert.deepEqual(b.months.map((m) => m.period), ['2026-08', '2026-09']);
  const aug = b.months[0];
  assert.deepEqual(aug.spend, { 'Compute Engine': 1840, 'Cloud Storage': 210 });
  assert.deepEqual(aug.regions, ['us', 'us-west1']);
  assert.deepEqual(aug.not_covered, { Networking: 96.15, 'Cloud Logging': 12.3 });
});

test('aws cost and usage report: product codes mapped, credits and tax left out, thousands separators read', () => {
  const b = readBill(f('aws-cur.csv'));
  assert.equal(b.vendor, 'aws');
  const oct = b.months[0];
  assert.equal(oct.period, '2026-10');
  assert.deepEqual(oct.spend, { 'Amazon EC2': 1250, 'Amazon RDS': 610, 'Amazon S3': 180.25, 'Elastic Load Balancing': 42.1 });
  assert.deepEqual(oct.regions, ['eu-west-1', 'us-east-1']);
  assert.deepEqual(oct.not_covered, { AWSCloudTrail: 9.8 });
});

test('azure cost details: meter categories mapped, region codes turned into region names', () => {
  const b = readBill(f('azure-cost-details.csv'));
  assert.equal(b.vendor, 'azure');
  assert.deepEqual(b.months[0].spend, { 'Azure Virtual Machines': 820, 'Azure App Service': 240, 'Azure Storage': 95.4 });
  assert.deepEqual(b.months[0].regions, ['East US', 'West Europe']);
  assert.deepEqual(b.months[0].not_covered, { Bandwidth: 14 });
});

test('anything else is refused with the formats it reads', () => {
  assert.equal(detect(parseCsv('date,amount\n2026-10-01,5\n')), null);
  assert.throws(() => readBill('date,amount\n2026-10-01,5\n'), /AWS Cost and Usage Report/);
  assert.throws(() => readBill(''), /no rows/);
});
