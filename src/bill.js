// Read a cloud bill export and turn it into what a check needs: for each month, the spend per covered service and the regions used.
// Formats: AWS Cost and Usage Report (CUR, CSV), Google Cloud billing export (CSV), Azure cost details export (CSV).
// Only covered services are counted; everything else is listed as not covered, with its amount, so nothing is silently dropped.

export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((c) => c !== '')) rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const col = (row, names) => { for (const n of names) { const k = Object.keys(row).find((h) => h.toLowerCase() === n.toLowerCase()); if (k && row[k] !== '') return row[k]; } return ''; };
const num = (v) => { const n = Number(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const month = (v) => { const m = /(\d{4})-(\d{2})/.exec(String(v)) || /^(\d{4})(\d{2})$/.exec(String(v).trim()); if (m) return `${m[1]}-${m[2]}`; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 7); };

// ---------- vendor maps: bill names -> the service names on our rule cards
const AWS = { AmazonEC2: 'Amazon EC2', AmazonS3: 'Amazon S3', AmazonRDS: 'Amazon RDS', AWSLambda: 'AWS Lambda', AmazonDynamoDB: 'Amazon DynamoDB', AWSELB: 'Elastic Load Balancing', AmazonCloudFront: 'Amazon CloudFront', AmazonEKS: 'Amazon EKS', AWSQueueService: 'Amazon SQS', AmazonApiGateway: 'Amazon API Gateway' };
const GCP = { 'Compute Engine': 'Compute Engine', 'Cloud Storage': 'Cloud Storage', 'Cloud SQL': 'Cloud SQL', 'Cloud Run': 'Cloud Run', 'Kubernetes Engine': 'Google Kubernetes Engine', 'Google Kubernetes Engine': 'Google Kubernetes Engine', BigQuery: 'BigQuery', 'Cloud Pub/Sub': 'Pub/Sub', 'Pub/Sub': 'Pub/Sub', 'Cloud Load Balancing': 'Cloud Load Balancing', 'Networking': null, 'Cloud Functions': 'Cloud Functions', 'Cloud Run functions': 'Cloud Functions', 'Cloud Firestore': 'Firestore', Firestore: 'Firestore' };
const AZURE = [[/^virtual machines?/i, 'Azure Virtual Machines'], [/^storage/i, 'Azure Storage'], [/^sql database/i, 'Azure SQL Database'], [/^azure app service|^app service/i, 'Azure App Service'], [/kubernetes|^aks/i, 'Azure Kubernetes Service'], [/^functions|azure functions/i, 'Azure Functions'], [/cosmos db/i, 'Azure Cosmos DB'], [/^load balancer/i, 'Azure Load Balancer'], [/^service bus/i, 'Azure Service Bus'], [/front door/i, 'Azure Front Door']];
const AZURE_REGIONS = { eastus: 'East US', eastus2: 'East US 2', westus: 'West US', westus2: 'West US 2', westus3: 'West US 3', centralus: 'Central US', northeurope: 'North Europe', westeurope: 'West Europe', uksouth: 'UK South', ukwest: 'UK West', southeastasia: 'Southeast Asia', eastasia: 'East Asia', japaneast: 'Japan East', australiaeast: 'Australia East', canadacentral: 'Canada Central', francecentral: 'France Central', germanywestcentral: 'Germany West Central', southafricanorth: 'South Africa North', brazilsouth: 'Brazil South', centralindia: 'Central India' };

export function detect(rows) {
  const h = Object.keys(rows[0] || {}).map((x) => x.toLowerCase());
  if (h.includes('lineitem/productcode')) return 'aws';
  if (h.some((x) => x === 'service.description' || x === 'service description') && h.some((x) => /^cost/.test(x))) return 'gcp';
  if (h.some((x) => x === 'metercategory' || x === 'servicename') && h.some((x) => /costinbillingcurrency|^cost$|pretaxcost/.test(x))) return 'azure';
  return null;
}

export function readBill(text) {
  const rows = parseCsv(text);
  if (!rows.length) throw Object.assign(new Error('the file has no rows'), { code: 'BAD_BILL' });
  const format = detect(rows);
  if (!format) throw Object.assign(new Error('not a bill export this reads: use an AWS Cost and Usage Report CSV, a Google Cloud billing export CSV or an Azure cost details CSV'), { code: 'BAD_BILL' });
  const months = {};
  const at = (m) => (months[m] ||= { spend: {}, regions: new Set(), not_covered: {}, rows: 0 });
  for (const r of rows) {
    let m, service, region, cost, billName;
    if (format === 'aws') {
      if (/credit|refund|tax/i.test(col(r, ['lineItem/LineItemType']))) continue;
      m = month(col(r, ['bill/BillingPeriodStartDate', 'lineItem/UsageStartDate']));
      billName = col(r, ['lineItem/ProductCode']); service = AWS[billName];
      region = col(r, ['product/regionCode', 'product/region']);
      cost = num(col(r, ['lineItem/UnblendedCost', 'lineItem/NetUnblendedCost', 'lineItem/BlendedCost']));
    } else if (format === 'gcp') {
      m = month(col(r, ['invoice.month', 'invoice month', 'usage_start_time', 'usage start date', 'usage_start_date']));
      billName = col(r, ['service.description', 'service description']); service = GCP[billName] ?? undefined;
      region = col(r, ['location.region', 'region', 'location.location', 'location']);
      cost = num(col(r, ['cost', 'cost ($)', 'cost (usd)']));
    } else {
      m = month(col(r, ['Date', 'UsageDate', 'BillingPeriodStartDate']));
      billName = col(r, ['MeterCategory', 'ServiceName']); service = AZURE.find(([re]) => re.test(billName))?.[1];
      const loc = col(r, ['ResourceLocation', 'Location']).toLowerCase().replace(/\s+/g, '');
      region = AZURE_REGIONS[loc] || col(r, ['ResourceLocation', 'Location']);
      cost = num(col(r, ['CostInBillingCurrency', 'Cost', 'PreTaxCost']));
    }
    if (!m || !cost) continue;
    const slot = at(m); slot.rows++;
    if (!service) { const k = billName || 'unnamed'; slot.not_covered[k] = (slot.not_covered[k] || 0) + cost; continue; }
    slot.spend[service] = (slot.spend[service] || 0) + cost;
    if (region && !/^global$/i.test(region)) slot.regions.add(region);
  }
  const vendor = format === 'aws' ? 'aws' : format === 'gcp' ? 'gcp' : 'azure';
  const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 100) / 100]).sort((a, b) => b[1] - a[1]));
  return {
    vendor, format,
    months: Object.keys(months).sort().map((m) => ({ period: m, spend: round(months[m].spend), regions: [...months[m].regions].sort(), not_covered: round(months[m].not_covered), rows: months[m].rows })),
  };
}
