// Vendors whose public SLA offers service credits AND whose incident history can be read by machine.
export const VENDORS = [
  { vendor: 'github', name: 'GitHub', source: 'statuspage', host: 'www.githubstatus.com' },
  { vendor: 'jira', name: 'Jira', telegraph_service: 'Atlassian Jira Software', source: 'statuspage', host: 'jira-software.status.atlassian.com' },
  { vendor: 'confluence', name: 'Confluence', telegraph_service: 'Atlassian Confluence', source: 'statuspage', host: 'confluence.status.atlassian.com' },
  { vendor: 'jira-service-management', name: 'Jira Service Management', telegraph_service: 'Atlassian Jira Service Management', source: 'statuspage', host: 'jira-service-management.status.atlassian.com' },
  { vendor: 'bitbucket', name: 'Bitbucket', telegraph_service: 'Atlassian Bitbucket', source: 'statuspage', host: 'bitbucket.status.atlassian.com' },
  { vendor: 'vercel', name: 'Vercel', source: 'statuspage', host: 'www.vercel-status.com' },
  { vendor: 'digitalocean', name: 'DigitalOcean', source: 'statuspage', host: 'status.digitalocean.com' },
  { vendor: 'twilio', name: 'Twilio', source: 'statuspage', host: 'status.twilio.com' },
  { vendor: 'linode', name: 'Linode (Akamai Cloud)', telegraph_service: 'Linode', source: 'statuspage', host: 'status.linode.com' },
  { vendor: 'mailgun', name: 'Mailgun', source: 'statuspage', host: 'status.mailgun.com' },
  { vendor: 'sanity', name: 'Sanity', source: 'statuspage', host: 'www.sanity-status.com' },
  { vendor: 'prisma', name: 'Prisma', source: 'statuspage', host: 'www.prisma-status.com' },
  { vendor: 'mapbox', name: 'Mapbox', source: 'statuspage', host: 'status.mapbox.com' },
  { vendor: 'buildkite', name: 'Buildkite', source: 'statuspage', host: 'buildkitestatus.com' },
  { vendor: 'aws', name: 'AWS', source: 'aws' },
  { vendor: 'gcp', name: 'Google Cloud', source: 'gcp' },
  { vendor: 'azure', name: 'Microsoft Azure', source: 'azure' },
];

// Blockchain RPC providers: public status history, but the credit SLA is in each customer's own order form. The customer
// pastes it (src/byosla.js); these lists say which status-page parts are each chain's mainnet RPC.
export const RPC_PROVIDERS = [
  { vendor: 'alchemy', name: 'Alchemy', source: 'statuspage', host: 'status.alchemy.com', byo: true,
    chains: { ethereum: ['Ethereum'], solana: ['Solana'], base: ['Base'], polygon: ['Polygon'], arbitrum: ['Arbitrum'], optimism: ['Optimism'] } },
  { vendor: 'quicknode', name: 'QuickNode', source: 'statuspage', host: 'status.quicknode.com', byo: true,
    chains: { ethereum: ['Ethereum - Mainnet'], solana: ['Solana - Mainnet'], base: ['Base - Mainnet'], polygon: ['Polygon - Mainnet'], arbitrum: ['Arbitrum - Mainnet Nitro'], optimism: ['Optimism - Mainnet'] } },
  { vendor: 'infura', name: 'Infura', source: 'statuspage', host: 'status.infura.io', byo: true,
    chains: { ethereum: ['Mainnet HTTPS JSON-RPC API', 'Mainnet WebSocket JSON-RPC API'], solana: ['Solana Mainnet HTTPS JSON-RPC API', 'Solana Mainnet WebSocket JSON-RPC API'], base: ['Base Mainnet'],
      polygon: ['Polygon Mainnet HTTPS JSON-RPC API', 'Polygon Mainnet WebSocket JSON-RPC API'], arbitrum: ['Arbitrum Mainnet HTTPS JSON-RPC API', 'Arbitrum Mainnet WebSocket JSON-RPC API'], optimism: ['Optimism Mainnet HTTPS JSON-RPC API', 'Optimism Mainnet WebSocket JSON-RPC API'] } },
];
export const CHAIN_NAMES = { ethereum: 'Ethereum', solana: 'Solana', base: 'Base', polygon: 'Polygon', arbitrum: 'Arbitrum', optimism: 'Optimism' };
// every source the collector reads: covered vendors and the RPC providers
export const ALL_SOURCES = [...VENDORS, ...RPC_PROVIDERS];
export const vendorInfo = (id) => ALL_SOURCES.find((x) => x.vendor === id);

// Providers read for their public status history only: no credit SLA card, so they never appear in a credit check.
// They are collected by their own job (scripts/status-build.js --collect), apart from ALL_SOURCES, so a status page
// that fails to answer can never hold up the hourly refresh of the covered vendors.
export const STATUS_ONLY = [
  { vendor: 'yotpo', name: 'Yotpo', source: 'statuspage', host: 'status.yotpo.com' },
  { vendor: 'bazaarvoice', name: 'Bazaarvoice', source: 'statuspage', host: 'status.bazaarvoice.com' },
  { vendor: 'xero', name: 'Xero', source: 'statuspage', host: 'status.xero.com' },
  { vendor: 'canva', name: 'Canva', source: 'statuspage', host: 'www.canvastatus.com' },
  { vendor: 'akamai', name: 'Akamai', source: 'statuspage', host: 'www.akamaistatus.com' },
  { vendor: 'snowflake', name: 'Snowflake', source: 'statuspage', host: 'status.snowflake.com' },
  { vendor: 'mongodb', name: 'MongoDB Cloud', source: 'statuspage', host: 'status.mongodb.com' },
  { vendor: 'squarespace', name: 'Squarespace', source: 'statuspage', host: 'status.squarespace.com' },
];

export const NOT_COVERED = [
  { name: 'Cloudflare', reason: 'publishes a credit SLA but no machine-readable incident history' },
  { name: 'Supabase', reason: 'no machine-readable incident history' },
  { name: 'OpenAI', reason: 'no machine-readable incident history' },
  { name: 'HashiCorp', reason: 'no machine-readable incident history' },
  { name: 'Fastly', reason: 'publishes a credit SLA; its status history is not machine-readable' },
  { name: 'Grafana Cloud', reason: 'SLA page could not be fetched or archived for checking' },
  { name: 'Netlify, Sentry, Render, CircleCI, Dropbox, Box, Elastic, npm', reason: 'no public SLA with service credits found' },
  { name: 'Helius', reason: 'its status page keeps no history and does not say which service an incident hit, so outages cannot be matched to a contract. Alchemy, QuickNode and Infura are checked against your own order form: see Bring your own SLA' },
  { name: 'Datadog, PagerDuty, Zoom, Slack, Okta, Heroku, MongoDB Atlas, SendGrid', reason: 'incident history not reachable as data' },
];

export function getVendor(id) {
  const v = VENDORS.find((x) => x.vendor === id);
  if (!v) throw Object.assign(new Error(`vendor "${id}" is not covered`), { code: 'VENDOR_NOT_COVERED' });
  return v;
}
