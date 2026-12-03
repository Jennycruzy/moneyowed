// Where each claim goes. The address comes from the vendor's own SLA where the SLA names one (an email or a
// support site), otherwise from the vendor's official support page. `check` is the web address AskLens is asked
// about: the page itself, or for an email the website of the domain the mail goes to.
const ATLASSIAN = { open: 'https://support.atlassian.com/contact/', from: 'sla', domains: ['atlassian.com'] };

export const CLAIM_LINKS = {
  aws: { open: 'https://console.aws.amazon.com/support/home', from: 'support', domains: ['aws.amazon.com', 'amazon.com'] },
  azure: { open: 'https://azure.microsoft.com/en-us/support/create-ticket/', from: 'support', domains: ['microsoft.com'] },
  bitbucket: ATLASSIAN,
  confluence: ATLASSIAN,
  jira: ATLASSIAN,
  'jira-service-management': ATLASSIAN,
  buildkite: { open: 'mailto:support@buildkite.com', check: 'https://buildkite.com/', from: 'sla', domains: ['buildkite.com'] },
  digitalocean: { open: 'mailto:success@digitalocean.com', check: 'https://www.digitalocean.com/', from: 'sla', domains: ['digitalocean.com'] },
  gcp: { open: 'https://cloud.google.com/support', from: 'support', domains: ['google.com'] },
  github: { open: 'https://support.github.com/', from: 'support', domains: ['github.com'] },
  linode: { open: 'https://cloud.linode.com/support/tickets', from: 'support', domains: ['linode.com'] },
  mailgun: { open: 'https://app.mailgun.com/support', from: 'support', domains: ['mailgun.com'] },
  mapbox: { open: 'mailto:info@mapbox.com', check: 'https://www.mapbox.com/', from: 'sla', domains: ['mapbox.com'] },
  prisma: { open: 'https://console.prisma.io/', from: 'support', domains: ['prisma.io'] },
  sanity: { open: 'mailto:sla.support@sanity.io', check: 'https://www.sanity.io/', from: 'sla', domains: ['sanity.io'] },
  twilio: { open: 'https://help.twilio.com/', from: 'sla', domains: ['twilio.com'] },
  vercel: { open: 'https://vercel.com/help', from: 'support', domains: ['vercel.com'] },
};

function hostOf(addr) {
  if (addr.startsWith('mailto:')) return addr.slice(7).split('@')[1].toLowerCase();
  return new URL(addr).hostname.toLowerCase();
}

// true when the address sits on one of the vendor's own domains (the domain itself or a subdomain of it)
export function onVendorDomain(addr, domains) {
  const host = hostOf(addr);
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

export function claimLink(vendor) {
  const l = CLAIM_LINKS[vendor];
  if (!l) return null;
  return {
    open: l.open,
    check: l.check || l.open,
    kind: l.open.startsWith('mailto:') ? 'email' : 'page',
    from: l.from === 'sla' ? 'named in the vendor\'s SLA' : 'the vendor\'s official support page',
    on_vendor_domain: onVendorDomain(l.open, l.domains) && onVendorDomain(l.check || l.open, l.domains),
  };
}
