// Questions that ask what a reply means under the HTTP standard, with no address to check: a status code or a GraphQL
// reply. Each line states what the standard says and what a monitor can conclude from it. Anything else returns null.
const FACTS = {
  204: ['No Content', 'the request succeeded and there is deliberately no body', 'healthy; an empty body is correct here'],
  301: ['Moved Permanently', 'the resource has a new permanent address, given in the Location header', 'reachable; follow the redirect and judge the final reply'],
  302: ['Found', 'the resource is temporarily at the address in the Location header', 'reachable; follow the redirect and judge the final reply'],
  304: ['Not Modified', 'the cached copy is still valid, and the reply carries no body', 'healthy; it answers a conditional request'],
  401: ['Unauthorized', 'credentials are missing or not accepted, and the reply must carry a WWW-Authenticate header', 'reachable, and the endpoint exists; the monitor needs valid credentials before it can judge health'],
  403: ['Forbidden', 'the server understood the request and refuses it', 'reachable; the refusal is about permission, not an outage'],
  404: ['Not Found', 'no current representation was found for that address', 'the server is up, but this address does not serve the resource'],
  405: ['Method Not Allowed', 'the server knows the method but this resource does not support it, and the reply must carry an Allow header listing the methods that are supported', 'the endpoint is not missing (that would be 404); send one of the methods in Allow, for example GET, before judging health'],
  410: ['Gone', 'the resource was removed and that is likely to be permanent', 'the server is up, but the endpoint has been retired'],
  429: ['Too Many Requests', 'the client sent too many requests in a given time, and the reply may carry Retry-After (RFC 6585)', 'reachable; the monitor is being rate limited, so slow it down before judging health'],
  500: ['Internal Server Error', 'the server met an unexpected condition and could not fulfil the request', 'reachable but unhealthy'],
  502: ['Bad Gateway', 'a gateway or proxy got an invalid reply from the server behind it', 'unhealthy; the front answers and the fault is behind it'],
  503: ['Service Unavailable', 'the server is temporarily overloaded or in maintenance, and the reply may carry Retry-After', 'unhealthy for now, and expected to recover'],
  504: ['Gateway Timeout', 'a gateway or proxy did not get a reply in time from the server behind it', 'unhealthy; the front answers and the server behind it is too slow or down'],
};
// questions about how health checks work, each answered only when the question is plainly that one
const CONCEPTS = [
  [/^(?=[\s\S]*\b(?:alternat\w*|every (?:second|other)|half (?:of )?(?:the|our|all)?)\b)(?=[\s\S]*\b200\b)(?=[\s\S]*\b50\d\b)(?=[\s\S]*\b(?:prob|check|ping|request|repl|response|poll)\w*)/i, 'Degraded, and more exactly flapping: an intermittent failure, neither up nor down. With half of the probes failing, about 50% of requests succeed, which is far below any usual availability target. When the failures show no pattern by region, that points away from the network and towards the service itself; a common cause is one of two instances behind a load balancer being broken, which a check of each instance would show. Do not let single probes flip the status up and down: judge the error rate over a window, keep the incident open until the probes stay clean, and count the failed probes as downtime.'],
  [/\blive(?:ness|z)\b[^?]*\bread(?:iness|yz)\b|\bread(?:iness|yz)\b[^?]*\blive(?:ness|z)\b/i, 'A liveness probe asks whether the process should be restarted; a readiness probe asks whether it can take traffic now. A failed liveness probe leads to a restart. A failed readiness probe only takes the instance out of the load balancer until it passes. Liveness should not test databases or other dependencies, because their outage would restart healthy processes; readiness may test the ones needed to serve a request.'],
  [/\b200\b[^?]*["'“]?status["'”]?\s*[:=]?\s*["'“]?(?:degraded|down|fail(?:ed|ing)?|unhealthy|error|critical)\b|\bbody\b[^?]*\b(?:says|reports|contains|shows)\b[^?]*\b(?:degraded|down|fail(?:ed|ing)?|unhealthy|error)\b[^?]*\b200\b/i, 'Not healthy. The HTTP 200 shows only that the health endpoint answered; the body is the service\'s own report, and it reports a problem. Treat it as degraded, or as down if the body says down or failed: read the body, name the failing component and alert on it. A monitor that looks only at the status code would miss this, so the endpoint should also return 503 when it cannot serve.'],
  [/\bfollow\b[^?]*\bredirects?\b|\bredirects?\b[^?]*\bfollow/i, 'Follow the redirect and judge the final reply, with a limit on the number of hops, and record the first status and the final address. A redirect alone shows that the server answers, not that the resource works. If the endpoint is an API that should not redirect, report the unexpected 3xx as a fault: it is often a login page or an old address.'],
];
export function httpFact(t) {
  if (/https?:\/\//i.test(t) || !/\?/.test(t)) return null;
  for (const [re, say] of CONCEPTS) if (re.test(t)) return say;
  if (/\bgraphql\b/i.test(t) && /\berrors?\b/i.test(t) && /\bdata\b/i.test(t) && /\b200\b/.test(t) && !/\b(?:no|without|empty)\s+(?:an?\s+)?errors?\b|\berrors?["']?\s*:\s*(?:\[\s*\]|null)/i.test(t)) return /\bdata["']?\s*(?::|is|=|was)\s*null\b|(?<!non-)(?<!non )\bnull data\b/i.test(t) ? 'Unhealthy. An HTTP 200 alone shows only that the server answered. With data null and an errors entry the whole GraphQL operation failed: nothing was returned. A health check should parse the body, treat any errors entry as a fault, and name the message and path in it.' : 'Degraded, not healthy. An HTTP 200 alone shows only that the server answered; it does not show that the GraphQL operation succeeded. With a non-null data entry and an errors entry together the result is a partial success: some fields resolved and others failed. A health check should parse the body and treat any errors entry as degraded, not healthy, and should name the failing paths.';
  if ( !/\b(?:per|under|according to|by)\b[^.?]{0,40}\b(?:rfc|spec\w*|standard)\b|\bwhat (?:should|does|do|must|can)\b|\bdoes\b[^?]*\bmean\b/i.test(t)) return null;
  const codes = [...new Set((t.match(/\b[2-5]\d\d\b/g) || []))]; if (codes.length !== 1 || !FACTS[codes[0]]) return null;
  if (!new RegExp(`\\b(?:HTTP|status|code|returns?|gets?|got|a|an)\\s+(?:a\\s+|an\\s+)?${codes[0]}\\b|\\b${codes[0]}\\s+${FACTS[codes[0]][0]}`, 'i').test(t)) return null;
  const [name, means, so] = FACTS[codes[0]];
  return `HTTP ${codes[0]} (${name}) means ${means}. For a health check: ${so}.`;
}
