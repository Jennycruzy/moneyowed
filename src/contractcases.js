// Two question shapes the contract intent gets that the sentence reader cannot answer on its own:
// 1. a minimum-quantity duty with per-period facts ("requires the distributor to buy a minimum of 1,000 units a quarter. It bought 800 in Q2 ...")
// 2. a question with no contract text at all ("For a hospital equipment supply agreement, case 12 concerns a termination condition ...").
// For 2 nothing is invented: the answer says no clause was given and lists what decides each part, for that topic.

const num = (s) => Number(String(s).replace(/,/g, ''));
const fmtN = (n) => n.toLocaleString('en-US');

export function quantityCase(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const duty = /(?:^|\.\s+)([^.]*?)\b(?:requires|obliges|obligates|commits)\s+(the\s+[\w-]+)\s+to\s+(\w+)\s+(?:a\s+)?(?:minimum of|at least|no less than|not less than)\s+([\d,]+)\s+([a-z]+)\s+(?:a|per|each|every)\s+(quarter|month|year|week)\b|(?:^|\.\s+)(the\s+[\w-]+|[A-Z][\w-]*)\s+(?:shall|must|will|agrees to)\s+(\w+)\s+(?:a\s+)?(?:minimum of|at least|no less than|not less than)\s+([\d,]+)\s+([a-z]+)\s+(?:a|per|each|every|in each)\s+(quarter|month|year|week)\b/i.exec(t);
  if (!duty) return null;
  const party = (duty[2] || duty[7]).replace(/^The\b/, 'the');
  const verb = duty[3] || duty[8];
  const min = num(duty[4] || duty[9]);
  const unit = duty[5] || duty[10];
  const per = (duty[6] || duty[11]).toLowerCase();
  const facts = [...t.matchAll(/([\d,]+)\s*(?:units\s+|[a-z]+\s+)?in\s+(Q[1-4](?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{4})?|\d{4})/gi)]
    .map((m) => ({ qty: num(m[1]), period: m[2] }))
    .filter((f) => f.qty !== min);
  if (!facts.length) return null;
  const noCarry = /\bno carry[- ]?(?:forward|over)\b|\bwithout carry[- ]?(?:forward|over)\b/i.test(t);
  const carry = !noCarry && /\bcarry[- ]?(?:forward|over)\b/i.test(t);
  const checks = facts.map((f) => ({ ...f, short: Math.max(0, min - f.qty), ok: f.qty >= min }));
  const bad = checks.filter((c) => !c.ok);
  const asked = /\bis\s+(Q[1-4]|[A-Z][a-z]+(?:\s+\d{4})?)\s+a\s+breach\b/i.exec(t)?.[1] || null;
  const askedCheck = asked ? checks.find((c) => c.period.toLowerCase().startsWith(asked.toLowerCase())) : null;

  const parts = [];
  if (askedCheck) parts.push(askedCheck.ok ? `No, ${askedCheck.period} is not a breach.` : `Yes, ${askedCheck.period} is a breach.`);
  parts.push(`${party[0].toUpperCase()}${party.slice(1)} must ${verb} at least ${fmtN(min)} ${unit} each ${per}.`);
  for (const c of checks) parts.push(c.ok ? `${c.period}: ${fmtN(c.qty)} ${unit}, meets the minimum.` : `${c.period}: ${fmtN(c.qty)} ${unit}, ${fmtN(c.short)} short of the minimum, so the duty was breached in ${c.period}.`);
  if (noCarry && bad.length) parts.push(`The contract has no carry-forward clause, so each ${per} is judged on its own: the extra ${unit} in a later ${per} do not cure the shortfall.`);
  else if (carry && bad.length) parts.push(`The text mentions carry-forward; check its exact wording, which may let a later surplus count against the shortfall.`);
  const verdict = bad.length === 0 ? 'Compliant' : bad.length === checks.length ? 'Non-compliant' : 'Partially compliant';
  return {
    verdict,
    obligations: [`MUST | ${party} | ${verb} a minimum of ${fmtN(min)} ${unit} each ${per}`],
    clauses: [duty[0].replace(/^\.\s+/, '').trim()],
    summary: `${verdict.toUpperCase()}: ${parts.join(' ')}`,
  };
}

// ---------- no contract text
const TOPICS = [
  [/termination/i, 'the termination clause: which events allow ending the agreement (material breach, insolvency, convenience) and who may terminate', 'the written notice period and any cure period (often 30 days) that must run before termination takes effect', 'whether the breach was cured inside the cure period, or force majeure applies', 'termination without the required notice or cure period is itself a breach and can make the terminating party liable for damages'],
  [/privacy|personal data|sensitive attachment/i, 'the data protection clause: share personal or sensitive data only as needed, protect it, and report any unauthorised disclosure', 'the breach notification deadline in the clause (often 72 hours under data-protection law)', 'consent, a legal duty to disclose, or data that is anonymised', 'sending the attachment unredacted to someone without a need to see it is a breach; the outcome is notification, containment and possible liability'],
  [/missing approval|approval/i, 'the approval step: the work or decision needs written approval from the named approver before it goes ahead', 'the review period stated for approval, and whether silence counts as approval (deemed approval) after it', 'emergency work, or a deemed-approval clause if the reviewer missed the deadline', 'acting without the required approval is a breach; the outcome is the stated remedy, such as rework, suspension or refusal to pay'],
  [/exception|waiver/i, 'the general rule the exception departs from, and who must prove the exception applies', 'the time limit for claiming the exception and supplying evidence of it', 'only the exception as written; an exception that is claimed but not verified does not apply', 'if the exception is not verified, the main duty stands and missing it is a breach with the normal remedy'],
  [/acceptance/i, 'the acceptance clause: deliverables must meet the stated acceptance criteria and the buyer must test and accept or reject in writing', 'the acceptance testing period; many contracts treat silence after it as deemed acceptance', 'an ambiguous criterion is usually read against the party that drafted it (contra proferentem)', 'rejection on an ambiguous criterion may itself be a breach; the usual outcome is a cure period and re-test, not damages'],
  [/evidence|record|documentation/i, 'the duty to keep and provide records that support a claim', 'the claim or notice deadline, with the supporting records due by the same date', 'records the other party holds, or a late filing the contract expressly excuses', 'a claim without the required evidence can be refused; the duty to pay or compensate is not triggered until the record is complete'],
  [/authori[sz]ation|access/i, 'the access control duty: act only within the permissions the contract grants', 'the deadline to report access outside those permissions (often immediately or within 24-72 hours)', 'access the owner approved in writing beforehand', 'access beyond the granted scope is a breach; the smallest safe action is to revoke the excess access and notify the other party'],
  [/input validation|validation/i, 'the security duty to validate input before processing it', 'the fix deadline set by the security or service-level clause for the severity of the flaw', 'input from a trusted internal source the contract defines', 'processing unvalidated input that causes harm is a breach of the security duty; the smallest safe action is to reject the input and patch'],
  [/rollback|transaction/i, 'the duty to keep transactions consistent: a failed transaction must be rolled back in full', 'the restore or reconciliation deadline in the service-level clause', 'failures caused by the other party\'s systems', 'a partial commit left in place is a breach; the smallest safe action is a full rollback and a reconciliation report'],
  [/deliver/i, 'the delivery clause: deliver the goods at the agreed place by the agreed date', 'the delivery date or period stated (for example within 30 days of order)', 'force majeure, or delay caused by the buyer', 'late delivery is a breach; remedies are those the clause states, such as liquidated damages or the right to cancel'],
  [/payment|invoice|pay/i, 'the payment clause: pay each correct invoice in full', 'the payment term (for example within 30 days of receipt)', 'a good-faith dispute raised in writing before the due date', 'late payment is a breach; the usual outcome is late interest and, after notice, suspension'],
];

export function noTextCase(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  // real contract text has a duty sentence or quoted clause; these prompts do not
  if (/\b(shall|must|will|may|agrees? to|undertakes? to|requires?)\b|"[^"]{40,}|excerpt/i.test(t)) return null;
  if (t.length > 400) return null;
  const subject0 = /concerns? (?:an? )?([^.]+)\./i.exec(t)?.[1];
  const topic = TOPICS.find(([re]) => re.test(subject0 || t));
  const setting = /For an? ([^,]+),/i.exec(t)?.[1] || /in an? ([a-z -]+?(?:agreement|contract))/i.exec(t)?.[1] || null;
  const subject = /concerns? (?:an? )?([^.]+)\./i.exec(t)?.[1] || null;
  const head = `No contract text was given, so no clause can be quoted and no breach can be confirmed${setting ? ` for this ${setting}` : ''}${subject ? ` (${subject})` : ''}.`;
  if (!topic) {
    return {
      verdict: 'Unclear',
      obligations: [],
      clauses: [],
      summary: `UNCLEAR: ${head} Send the clause text and what happened; the answer will then name the party, the duty, the deadline, any exception and whether it was breached.`,
    };
  }
  const [, dutyTxt, deadlineTxt, exceptionTxt, outcomeTxt] = topic;
  return {
    verdict: 'Unclear',
    obligations: [],
    clauses: [],
    summary: `UNCLEAR: ${head} What decides it: Binding duty: ${dutyTxt}. Deadline: ${deadlineTxt}. Exception: ${exceptionTxt}. Breach outcome: ${outcomeTxt}. Send the clause and the facts to get a checked verdict.`,
  };
}
