// Uptime and API health questions that bring their own readings: probe counts per region, or one captured reply.
// Every figure is copied from the question or worked out here from figures that are. Anything else returns null,
// so the question goes on to the live check or the provider's published record.
import { answerTerms, termsView } from './slaterms.js';
import { httpFact } from './httpfacts.js';
import { bodyError } from './probe.js';

const n = (s) => Number(String(s).replace(/,/g, ''));
const r = (x, d = 4) => Math.round(x * 10 ** d) / 10 ** d;
const tidy = (s) => String(s || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6000);
export const textOf = (q) => tidy(q.question || q.query || q.prompt || q.q);

// "Lagos 120 probes, 5 failed, handshake 138 ms; Warsaw 60 probes, 5 failed, handshake 81 ms"
export function probeTable(t) {
  const rows = [...t.matchAll(/([A-Z][A-Za-z .()-]{1,40}?)[\s:]+(\d[\d,]*)\s+(?:probes?|checks?|samples?)\s*,\s*(\d[\d,]*)\s+(failed|failures?|errors?|succeeded|ok|passed)\b([^;.]*)/g)].map((m) => {
    const total = n(m[2]), k = n(m[3]), failed = /^(succ|ok|pass)/i.test(m[4]) ? total - k : k;
    const ms = /(handshake|latency|response(?: time)?|connect(?:ion)?(?: time)?)\s*(?:of|was|:|=)?\s*(\d+(?:\.\d+)?)\s*ms/i.exec(m[5]);
    return { place: m[1].replace(/^.*[:.]\s*/, '').trim(), total, failed, measure: ms ? ms[1].toLowerCase() : null, ms: ms ? +ms[2] : null };
  });
  if (rows.length < 2 || rows.some((x) => !x.total || x.failed > x.total || x.failed < 0)) return null;
  const total = rows.reduce((a, x) => a + x.total, 0), failed = rows.reduce((a, x) => a + x.failed, 0), pct = r((total - failed) / total * 100);
  const timed = rows.every((x) => x.ms != null && x.measure === rows[0].measure) ? [...rows].sort((a, b) => b.ms - a.ms) : null;
  const tie = timed && timed[0].ms === timed[1].ms;
  return { uptime_pct: pct, rows, answer: `Overall uptime was ${pct}%: ${total - failed} of ${total} probes succeeded (${failed} failed) across ${rows.length} regions.${timed && !tie ? ` The slowest ${timed[0].measure} was ${timed[0].place} at ${timed[0].ms} ms.` : ''} Worked out from the probe counts in the question, not from a live check.` };
}

// One run of probes given as counts: "probed 288 times and 5 probes failed", "1,440 checks, of which 1,431 returned HTTP 200 and 9 timed out"
export function probeCounts(t) {
  if (!/\b(?:prob|check|monitor|ping|poll|request|sample|call)/i.test(t)) return null;
  const N = '(\\d[\\d,]*)', UNIT = '(?:probes?|checks?|requests?|pings?|polls?|calls?|samples?|attempts?)', OF = `(?:(?:of\\s+(?:them|those|these|which)|(?:(?:consecutive|successive|straight|single|other|more|further)\\s+)?${UNIT})\\s+)?`;
  const tot = new RegExp(`${N}\\s+(?:(?:health|synthetic|uptime|http|https|api|monitoring|ping)\\s+)?(?:times|${UNIT})\\b(?!\\s+(?:failed|fail|timed|errored|succeeded|passed|returned|were|got|did))`, 'i').exec(t);
  const bads = [...t.matchAll(new RegExp(`${N}\\s+${OF}(?:failed|fail|timed out|time-?outs?|errors?|errored|failures?|were (?:down|unsuccessful|lost)|got no (?:reply|answer|response)|did not (?:answer|respond|succeed|return)|returned (?:an? )?(?:HTTP\\s*)?(?:[45]\\d\\d|errors?))`, 'gi'))];
  const oks = [...t.matchAll(new RegExp(`${N}\\s+${OF}(?:returned (?:an? )?(?:HTTP\\s*)?2\\d\\d|succeeded|passed|were (?:ok|up|successful|fine|good)|came back (?:ok|fine|200))`, 'gi'))];
  const failedSum = bads.reduce((x, m) => x + n(m[1]), 0), okSum = oks.reduce((x, m) => x + n(m[1]), 0);
  const total = tot ? n(tot[1]) : oks.length && bads.length ? okSum + failedSum : null; if (!total || total < 2 || !(bads.length || oks.length)) return null;
  const failed = bads.length ? failedSum : total - okSum, good = total - failed; if (failed < 0 || failed > total) return null;
  const unclear = oks.length && bads.length && okSum + failedSum !== total;
  const pct = r(good / total * 100), goalM = /(\d{2,3}(?:\.\d+)?)\s*%\s*(?:uptime\s+|availability\s+)?(?:target|SLA|SLO|objective|commitment|goal|promise|guarantee)/i.exec(t) || /\b(?:target|SLA|SLO|meets?|met|against|objective|commitment|goal|promised?|guaranteed?|threshold|required?)\b[^%\d]{0,30}(\d{2,3}(?:\.\d+)?)\s*%/i.exec(t), goal = goalM ? +goalM[1] : null;
  const every = /\bevery\s+(?:(\d+(?:\.\d+)?)\s*)?(seconds?|secs?|minutes?|mins?|hours?)\b/i.exec(t), step = every ? (+(every[1] || 1)) * (/^s/i.test(every[2]) ? 1 / 60 : /^h/i.test(every[2]) ? 60 : 1) : null;
  const what = /checks?\b/i.test(tot ? tot[0] : t) ? 'checks' : 'probes', met = goal == null ? null : pct >= goal, allowed = goal == null ? null : Math.floor(total * (1 - goal / 100) + 1e-9);
  const head = goal == null ? `UPTIME ${pct}%` : `UPTIME ${pct}%, THE ${goal}% TARGET IS ${met ? 'MET' : 'MISSED'}`;
  return { uptime_pct: pct, goal, met, answer: `${head}: ${good.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} ${what} succeeded and ${failed.toLocaleString('en-US')} failed, and ${good.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} = ${pct}%.${goal == null ? '' : ` ${met ? `That is ${r(pct - goal)} points above the ${goal}% target` : `That is ${r(goal - pct)} points under the ${goal}% target`}: ${goal}% of ${total.toLocaleString('en-US')} allows at most ${allowed} failed ${what}, and ${failed.toLocaleString('en-US')} failed.`}${step ? ` At one ${what.slice(0, -1)} every ${step === 1 ? 'minute' : step < 1 ? `${Math.round(step * 60)} seconds` : `${step} minutes`}, the failed ones stand for about ${r(failed * step, 1)} minutes without a good reply.` : ''}${unclear ? ` The counts in the question do not add up (${okSum.toLocaleString('en-US')} good and ${failedSum.toLocaleString('en-US')} failed against ${total.toLocaleString('en-US')}); the failed count was used.` : ''} A timeout counts as a failed ${what.slice(0, -1)}. Worked out from the counts in the question; nothing was probed live.` };
}

// What a reply body says about its own health: "healthy": false, "db": "degraded", "status": "down"
const BAD_WORD = /^(?:degraded|down|unhealthy|unavailable|error|errors|failed|failing|fail|failure|critical|outage|offline|partial(?:_outage)?|major(?:_outage)?|timeout|unreachable|red|not[ _-]?ok|ko)$/i, HARD = /^(?:down|unhealthy|unavailable|failed|failing|fail|failure|critical|outage|offline|major(?:_outage)?|unreachable|red)$/i;
export function bodyState(v, depth = 0, at = '') {
  const out = []; if (!v || typeof v !== 'object' || depth > 3) return out;
  for (const [k, x] of Object.entries(v).slice(0, 60)) { const name = at ? `${at}.${k}` : k;
    if (x === false && /^(?:healthy|ok|success|up|alive|ready|available|is_?(?:healthy|up|ok|alive|ready))$/i.test(k)) out.push({ say: `${name} is false`, hard: true });
    else if (x === true && /^(?:degraded|down|unhealthy|failing|error|maintenance)$/i.test(k)) out.push({ say: `${name} is true`, hard: /^(?:down|unhealthy|failing)$/i.test(k) });
    else if (typeof x === 'string' && BAD_WORD.test(x.trim())) out.push({ say: `${name} is "${x.trim()}"`, hard: HARD.test(x.trim()) && /^(?:status|state|health|overall)$/i.test(k) });
    else if (x && typeof x === 'object') out.push(...bodyState(x, depth + 1, name)); }
  return out.slice(0, 8);
}

// One captured reply: "HTTP 200, response time 84 ms (limit 500 ms), dependencies [db=ok, redis=ok]",
// "must return 200 and at most 3 items. Saved reply: 200, {...}"
export function capturedReply(t) {
  if (/https?:\/\//i.test(t) || /\bper (?:the )?(?:rfc|.{0,40}specification)|\bwhat (?:should|does|do)\b/i.test(t)) return null;
  const reading = /\b(?:saved|captured|recorded|observed|actual)\s+(?:reply|response|answer)\s*:?\s*(?:HTTP\s*)?([1-5]\d\d)\b/i.exec(t) || /\b(?:returned|answered|replied|responded with|got)\s+(?:an?\s+)?(?:HTTP\s*)?([1-5]\d\d)\b/i.exec(t) || /\bHTTP(?:\s+status)?\s*:?\s*([1-5]\d\d)\b/i.exec(t);
  if (!reading) return null;
  const code = +reading[1], bad = [], good = []; let down = false, compared = 0;
  const want = /\b(?:must|should|expected to|has to)\s+(?:return|answer|give|reply with)\s+(?:HTTP\s*)?([1-5]\d\d)\b|\bexpected\s+(?:status\s*:?\s*)?(?:HTTP\s*)?([1-5]\d\d)\b/i.exec(t);
  if (want) { compared++; const w = +(want[1] || want[2]); if (code === w) good.push(`status ${code} as required`); else { bad.push(`status ${code} where ${w} is required`); down = true; } }
  else if (code >= 500) { bad.push(`server error HTTP ${code}`); down = true; } else if (code >= 400) bad.push(`HTTP ${code}`); else good.push(`HTTP ${code}`);
  const lat = /(?:response time|latency|took|in)\s*(?:of|was|:|=)?\s*(\d[\d,]*(?:\.\d+)?)\s*ms/i.exec(t), lim = /(?:limit|threshold|budget|max(?:imum)?|sla|under|within|below)\s*(?:of|is|:|=)?\s*(\d[\d,]*(?:\.\d+)?)\s*ms/i.exec(t);
  const ms = lat ? n(lat[1]) : null;
  if (ms != null && lim) { compared++; const l = n(lim[1]); (ms <= l ? good : bad).push(`${ms} ms against a ${l} ms limit`); }
  const deps = /\bdependenc\w*\s*:?\s*[[({]([^\])}]+)[\])}]/i.exec(t);
  if (deps) {
    const parts = deps[1].split(',').map((x) => /^\s*([\w .-]+?)\s*[=:]\s*([\w-]+)\s*$/.exec(x));
    if (parts.some((x) => !x)) return null;
    compared++; const off = parts.filter((x) => !/^(ok|up|healthy|pass|passing|true|green)$/i.test(x[2]));
    if (off.length) bad.push(...off.map((x) => `${x[1]} is ${x[2]}`)); else good.push(`all ${parts.length} dependencies ok`);
  }
  const most = /\bat most\s+(\d+)\s+(?:items?|rows?|results?|records?|entries)\b/i.exec(t);
  if (most) {
    const from = t.indexOf('{', reading.index), to = t.lastIndexOf('}'); let list = null;
    try { const body = JSON.parse(t.slice(from, to + 1)); list = Array.isArray(body) ? body : Object.values(body).filter(Array.isArray); list = Array.isArray(body) ? list : list.length === 1 ? list[0] : null; } catch { list = null; }
    if (!list) return null;
    compared++; (list.length <= +most[1] ? good : bad).push(`${list.length} item${list.length === 1 ? '' : 's'} returned against at most ${most[1]}`);
  }
  if (!compared) return null;      // a status code alone, with nothing to hold it against, is not a health check
  const word = !bad.length ? 'HEALTHY' : down ? 'UNHEALTHY' : 'DEGRADED';
  const lead = want || most ? `${bad.length ? 'FAIL' : 'PASS'} (${word})` : word;
  return { healthy: !bad.length, status_code: code, latency_ms: ms, answer: `${lead}: ${(bad.length ? bad : good).join('; ')}${bad.length && good.length ? ` (${good.join('; ')} passed)` : ''}. Judged on the reply quoted in the question, not on a live check.` };
}

// "HTTP 200, JSON {...}": the captured body itself is read: does it parse, does it report an error, which fields are empty
export function capturedBody(t) {
  const logged = /\b(?:answer(?:s|ed)?|return(?:s|ed)?|repl(?:ies|ied)|respond(?:s|ed)?|gives?|gave|came back)\s+(?:with\s+)?(?:an?\s+)?(?:HTTP\s*)?([1-5]\d\d)(?:\s+OK)?(?:\s+(?:in|after|within)\s+\d[\d.,]*\s*(?:ms|milliseconds?|s|secs?|seconds?))?\s*[,;]?\s*(?:with|and|but)\s+(?:a\s+|the\s+|its\s+)?(?:JSON\s+)?(?:body|payload|reply)\s*(?:is|was|of|says|reads|shows)?\s*[:=]?\s*(?=[{[])/i.exec(t);
  const m = /\bHTTP\s*:?\s*([1-5]\d\d)\s*[,;:]?\s*(?:with\s+|and\s+)?(?:a\s+|valid\s+)?JSON\s*(?:body|payload)?\s*[:=]?\s*(?=[{[])/i.exec(t) || logged; if (!m || !logged && /https?:\/\//i.test(t.slice(0, m.index))) return null;
  const from = m.index + m[0].length; let depth = 0, end = -1, str = false;
  for (let i = from; i < t.length; i++) { const c = t[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; } if (c === '"') str = true; else if (c === '{' || c === '[') depth++; else if ((c === '}' || c === ']') && --depth === 0) { end = i + 1; break; } }
  let v; try { v = JSON.parse(t.slice(from, end)); } catch { return null; }
  const code = +m[1], err = bodyError(v), list = Array.isArray(v), one = list ? v[0] : v; if (!one || typeof one !== 'object') return null;
  const keys = Object.keys(one), empty = keys.filter((k) => one[k] === null);
  // "Rule: status must be 200, payload must be JSON holding maxAllowed (number) and count (number)"
  const rest = t.slice(0, m.index) + ' ' + t.slice(end), rule = /\bstatus\s+(?:must|should|has to)\s+be\s+([1-5]\d\d)\b/i.exec(rest), types = [...rest.matchAll(/["']?\b([A-Za-z_]\w*)\b["']?\s*\((number|string|boolean|array|object|integer)\)/g)];
  if (/\bmust\b/i.test(rest) && !rule && !types.length) return null;      // a rule that could not be read is not passed over
  const typeOf = (x) => (Array.isArray(x) ? 'array' : x === null ? 'null' : typeof x), broken = [...(rule && +rule[1] !== code ? [`status ${code} where ${rule[1]} is required`] : []),
    ...types.filter(([, k, w]) => !(k in one) || (w === 'integer' ? !Number.isInteger(one[k]) : typeOf(one[k]) !== w)).map(([, k, w]) => (k in one ? `${k} is ${typeOf(one[k])}, not ${w}` : `${k} is missing`))];
  const around = t.slice(0, from) + ' ' + t.slice(end), TU = '(ms|milliseconds?|s|secs?|seconds?)\\b', toMs = (m) => n(m[1]) * (/^m/i.test(m[2]) ? 1 : 1000), say = (m) => `${m[1]} ${/^m/i.test(m[2]) ? 'ms' : 's'}`;
  const lim = new RegExp(`\\b(?:limit|threshold|budget|under|within|below|at most|max(?:imum)?|target|SLO)\\s*(?:of|is|was|:|=)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*${TU}`, 'i').exec(around), lat = new RegExp(`\\b(?:took|in|after|latency|response time)\\s*(?:of|was|:|=)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*${TU}`, 'i').exec(lim ? around.replace(lim[0], ' ') : around);
  if (lat && lim && toMs(lat) > toMs(lim)) broken.push(`${say(lat)} against a ${say(lim)} limit`);
  const state = bodyState(v), ok = code >= 200 && code < 300 && !err && !broken.length && !state.length, held = rule || types.length ? (broken.length ? ` Rule broken: ${broken.join('; ')}.` : ` The stated rule is met${types.length ? ` (${types.map(([, k, w]) => `${k} is a ${w}`).join(', ')})` : ''}.`) : broken.length ? ` Over the limit: ${broken.join('; ')}.` : '';
  return { healthy: ok, status_code: code, answer: `${ok ? 'HEALTHY' : rule && broken.length ? 'NOT HEALTHY: it breaks the stated rule. DEGRADED' : code >= 500 || state.some((x) => x.hard) ? 'UNHEALTHY' : 'DEGRADED'}${state.length ? `: the body itself reports trouble (${state.map((x) => x.say).join(', ')}), and a success code does not outweigh that. ` : ': '}HTTP ${code} with valid JSON, ${list ? `an array of ${v.length} whose items have` : 'an object with'} ${keys.length} field${keys.length === 1 ? '' : 's'} (${keys.slice(0, 14).map((k) => `${k}: ${one[k] === null ? 'null' : Array.isArray(one[k]) ? 'array' : typeof one[k]}`).join(', ')}${keys.length > 14 ? ', and more' : ''}).${held}${err ? ` The body reports an error (${err}).` : ''} Nullability: ${empty.length ? `${empty.join(', ')} ${empty.length === 1 ? 'is' : 'are'} null here, so a client must handle that` : 'no field is null in this reply; a single reply cannot show which fields may be null or missing in others, so a client should still guard for it'}. Judged on the reply quoted in the question, not on a live check.` };
}

// A downtime figure set against an uptime commitment in the same question.
export function downtimeAgainstTarget(q, t, now) {
  const a = answerTerms({ question: t, service: q.service, period: q.period }, { now }), up = a.checks.find((c) => c.check === 'uptime');
  return a.compliant != null && up && up.downtime_minutes != null ? { ...termsView(a), margin: up.margin_minutes } : null;
}

// "One city reports timeouts while five others succeed": the address is up, and the fault sits with the one that fails.
export function oneOfMany(t) {
  const NUM = '(two|three|four|five|six|seven|eight|nine|ten|\\d+)', PLACE = '(?:cit(?:y|ies)|regions?|locations?|countr(?:y|ies)|monitors?|probes?|vantage points?|networks?|sites?)';
  const one = new RegExp(`\\b(?:one|a single|only one)\\s+(?:[a-z]+\\s+)?${PLACE}\\b[^.;?]{0,60}\\b(?:time(?:s|d)? ?outs?|fail\\w*|unreachable|errors?|down)\\b`, 'i').exec(t);
  const many = new RegExp(`\\b(?:(?:all\\s+)?${NUM}\\s+other|(?:all\\s+)?(?:the\\s+)?other\\s+${NUM})\\s+(?:[a-z]+\\s+)?${PLACE}\\b[^.;?]{0,80}\\b(?:succeed\\w*|ok|pass\\w*|reach\\w*|200|up|healthy)\\b`, 'i').exec(t);
  if (!one || !many || /\b(?:not|never|cannot|can't)\s+(?:succeed|pass|reach)/i.test(many[0])) return null;
  const code = /\b(200|204|30[12478])\b/.exec(t.slice(many.index));
  return { status_code: code ? +code[1] : null, answer: `The service is up: ${many[1] || many[2]} other places reach it${code ? ` with HTTP ${code[1]}` : ''}. The failure is local to the one that cannot, so check that monitor and its network path; it is not an outage of the service. Judged on the readings in the question, not on a live check.` };
}

// "checked each minute for 24 hours from three regions ... in 90 minutes only one region failed, in 23 minutes two or more failed ... down only if at least two regions fail"
const COUNT = { one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }, NUMW = '(one|single|two|three|four|five|six|\\d)', cnt = (x) => COUNT[x.toLowerCase()] || +x;
export function quorumMinutes(t) {
  const span = /\b(?:each|every|once (?:a|per))\s+minute\b[^.;]{0,40}?\bfor\s+(?:the\s+)?(?:(\d+|a|one)\s+)?(?:(full)\s+)?(hour|day|week)s?\b/i.exec(t), need = new RegExp(`\\b(?:down|outage|unavailable|failed)\\b[^.;]{0,30}\\b(?:only\\s+)?(?:if|when)\\s+(?:(?:at\\s+least|a\\s+minimum\\s+of)\\s+)?${NUMW}(?:\\s+or\\s+more)?\\s+(?:regions?|locations?|places|probes?|monitors?)\\s+(?:fail|are\\s+down)`, 'i').exec(t); if (!span || !need) return null;
  const total = (/^\d+$/.test(span[1] || '') ? +span[1] : 1) * { hour: 60, day: 1440, week: 10080 }[span[3].toLowerCase()], min = cnt(need[1]), rows = [...t.matchAll(new RegExp(`\\b(?:in|for)\\s+(\\d[\\d,]*)\\s+(?:other\\s+)?minutes?,?\\s+(?:only\\s+|at\\s+least\\s+|exactly\\s+|just\\s+|all\\s+)?${NUMW}(\\s+or\\s+more)?\\b`, 'gi'))].map((m) => ({ min: n(m[1]), k: cnt(m[2]) })); if (!rows.length) return null;
  const down = rows.filter((x) => x.k >= min).reduce((a, x) => a + x.min, 0), other = rows.filter((x) => x.k < min).reduce((a, x) => a + x.min, 0); if (down > total) return null; const pct = r((total - down) / total * 100), g = /\b(?:goal|target|objective|SLA|SLO)\b[^.;%]{0,40}?(\d{2,3}(?:\.\d+)?)\s?%/i.exec(t), goal = g ? +g[1] : null, exact = (total - down) / total * 100, met = goal == null ? null : exact >= goal, allow = goal == null ? null : r(total * (100 - goal) / 100);
  return { uptime_pct: pct, goal, met, answer: `Uptime was ${pct}%${goal == null ? '' : `, which ${met ? 'meets' : 'MISSES'} the ${goal}% goal`}: ${down} of ${total.toLocaleString('en-US')} minutes count as down, because at least ${min} region${min > 1 ? 's' : ''} failed in them.${other ? ` The ${other} minutes with fewer failing regions count as up by the stated rule.` : ''}${goal == null ? '' : ` The goal allows ${allow} minutes of downtime${met ? '' : `, so it was passed by ${r(down - total * (100 - goal) / 100)} minutes`}.`} Worked out from the figures in the question, not from a live check.` };
}
// "GET /health -> HTTP 502 Bad Gateway": one probe result, with nothing else to judge it by
export function probeResult(t) {
  if (/https?:\/\//i.test(t)) return null; const m = [...t.matchAll(/(?:->|→|=>|\bresult:?|\breturned|\bgot)\s*(?:HTTP\s*(?:\/\d(?:\.\d)?\s*)?)(\d{3})\b/gi)]; if (m.length !== 1) return null; const c = +m[0][1]; if (c < 200 || c > 599) return null; const path = (/\b(?:GET|HEAD|POST)\s+(\/[\w./-]*)/.exec(t) || [])[1], bad = c >= 500, why = { 500: 'the application failed on the request', 502: 'a gateway or proxy answered, but the server behind it gave no valid reply', 503: 'the service is overloaded, stopped or in maintenance', 504: 'a gateway answered, but the server behind it was too slow' }[c];
  return { status_code: c, up: !bad, healthy: c < 300 ? true : bad ? false : null, answer: `${bad ? 'UNHEALTHY' : c < 300 ? 'HEALTHY on this one result' : 'NOT CONFIRMED'}: ${path ? `${path} ` : 'the check '}returned HTTP ${c}${why ? `, which means ${why}` : c < 300 ? ', a success code' : c < 400 ? ', a redirect, so the check never reached a health reply' : ', so the server is up but refused or did not find the request'}. ${bad ? 'Look at the server behind it first: is it running, and does the gateway reach it? One result can be a passing fault, so repeat it before calling it an outage.' : 'The status code alone does not show that the body or the services behind it are right.'} Judged on the result in the question, not on a live check.` };
}

// a reply that arrives after the monitor has stopped waiting: "200 after 28 seconds, monitor timeout 10 seconds"
export function slowReply(t) {
  if (/https?:\/\//i.test(t)) return null; const sec = (m) => (m ? +m[1].replace(',', '.') * (/^m(?:s|illi)/i.test(m[2]) ? 0.001 : /^min/i.test(m[2]) ? 60 : 1) : null), U = '(ms|milliseconds?|s|secs?|seconds?|min(?:ute)?s?)\\b';
  const lm = new RegExp(`\\btime-?out\\b[^.?;,]{0,40}?(\\d+(?:[.,]\\d+)?)\\s*${U}`, 'i').exec(t) || new RegExp(`(\\d+(?:[.,]\\d+)?)[\\s-]*${U}[^.?;,]{0,20}\\btime-?out\\b`, 'i').exec(t), lim = sec(lm), took = sec(new RegExp(`\\b(?:takes?|took|after|in|answers? in|responds? in|response time(?: of| is)?|latency(?: of| is)?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${U}`, 'i').exec(lm ? t.replace(lm[0], ' ') : t)), code = +((/\b(?:returns?|returned|status|HTTP|with a?)\s*(?:code\s*)?(\d{3})\b/i.exec(t) || [])[1] || 0) || null;
  if (lim == null || took == null) return null; const f = (x) => (x >= 1 ? `${+x.toFixed(1)} s` : `${Math.round(x * 1000)} ms`), layers = [/\bTCP\b[^.,;]{0,30}\b(?:succe\w+|ok|works?|opens?|connects?)\b/i.test(t) && 'TCP', /\bTLS\b[^.,;]{0,30}\b(?:succe\w+|ok|works?|completes?)\b/i.test(t) && 'TLS'].filter(Boolean);
  if (took <= lim) return { up: true, status_code: code, latency_ms: Math.round(took * 1000), answer: `AVAILABLE, AND SLOW IF THE TARGET SAYS SO: the reply came in ${f(took)}, inside the monitor's ${f(lim)} timeout${code ? `, with HTTP ${code}` : ''}, so the check passes. Whether ${f(took)} is acceptable is a latency question, measured against the response-time target and not against availability. Judged on the readings in the question, not on a live check.` };
  return { up: false, status_code: null, latency_ms: Math.round(took * 1000), answer: `UNAVAILABLE FOR THIS CHECK (a timeout failure): the monitor stops waiting at ${f(lim)}, so it records a timeout and never sees the ${code ? `HTTP ${code}` : 'reply'} that arrives at ${f(took)}. A check passes only when the whole reply comes back inside the timeout; a late ${code || 200} counts the same as no reply. ${layers.length ? `${layers.join(' and ')} succeeding shows the host is reachable and the network path and certificate are fine, so this is not a network outage: the fault is in the application or what it waits on (a slow query, a blocked worker, an overloaded upstream). ` : ''}Classify it as down for the availability figure, with the cause recorded as timeout and the layer as HTTP response${layers.length ? ', not connection' : ''}; in incident terms it is a severe performance degradation, which most SLAs treat as unavailability once requests go past the stated limit. One failed check alone should not open an incident: confirm with a retry and a second location, and count downtime from the first failed check to the first passing one. Raising the timeout to ${f(Math.ceil(took + 2))} would make the check pass and hide the problem, so the fix belongs in the service. Judged on the readings in the question, not on a live check.` };
}

// kind: 'record' (uptime answers) or 'history' (API health answers). Null when the question brings no readings.
export function answerStated(q, kind, { now = new Date() } = {}) {
  const t = textOf(q); if (!t) return null;
  const basis = 'the readings in the question; arithmetic done in code';
  const up = { is_up: null, url: null, status_code: null, latency_ms: null, error: null }, api = { healthy: null, url: null, status_code: null, latency_ms: null, content_type: null };
  const blank = kind === 'record' ? up : api;
  const p = probeTable(t); if (p) return { ...blank, status: 'calculated', uptime_pct: p.uptime_pct, answer: p.answer, basis };
  const pc = probeCounts(t); if (pc) return { ...blank, status: 'calculated', uptime_pct: pc.uptime_pct, ...(pc.goal != null && { sla_target_pct: pc.goal, compliant: pc.met }), answer: pc.answer, basis };
  const m = quorumMinutes(t); if (m) return { ...blank, status: 'calculated', uptime_pct: m.uptime_pct, sla_target_pct: m.goal, compliant: m.met, answer: m.answer, basis };
  const v = oneOfMany(t); if (v) return { ...blank, ...(kind === 'record' ? { is_up: true } : { healthy: true }), status_code: v.status_code, status: 'calculated', answer: v.answer, basis };
  const sl = slowReply(t); if (sl) return { ...blank, ...(kind === 'record' ? { is_up: sl.up } : { healthy: sl.up }), status_code: sl.status_code, latency_ms: sl.latency_ms, status: 'calculated', answer: sl.answer, basis };
  const j = capturedBody(t); if (j) return { ...blank, ...(kind === 'record' ? { is_up: j.status_code < 500 } : { healthy: j.healthy, content_type: 'application/json' }), status_code: j.status_code, status: 'calculated', answer: j.answer, basis };
  const h = q.url ? null : httpFact(t); if (h) return { ...blank, status: 'explained', answer: h, basis: 'the HTTP standard; nothing was checked live' };
  const c = q.url ? null : capturedReply(t);
  if (c) return { ...blank, ...(kind === 'record' ? { is_up: c.status_code < 500 } : { healthy: c.healthy }), status_code: c.status_code, latency_ms: c.latency_ms, status: 'calculated', answer: c.answer, basis };
  const one = q.url ? null : probeResult(t); if (one) return { ...blank, ...(kind === 'record' ? { is_up: one.up } : { healthy: one.healthy }), status_code: one.status_code, status: 'calculated', answer: one.answer, basis };
  const d = downtimeAgainstTarget(q, t, now); if (d) return { ...blank, status: 'calculated', uptime_pct: d.uptime_pct, sla_target_pct: d.sla_target_pct, compliant: d.compliant, answer: d.answer, basis };
  return null;
}
