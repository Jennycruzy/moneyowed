// Renewal pack: before a team renews a vendor, one page with the vendor's last year against its own contract.
// Every period is an ordinary check (same engine, same records), so each row links to a check anyone can recompute.
// The points to negotiate are not advice: each one is a clause of the vendor's own SLA, quoted, next to what the
// year's records show about it.

const MONTH = /^\d{4}-\d{2}$/;

// the last n complete periods before `now`, oldest first
export function lastPeriods(kind, n = 12, now = new Date()) {
  const out = [];
  if (kind === 'quarter') {
    let y = now.getUTCFullYear(), q = Math.floor(now.getUTCMonth() / 3); // current quarter index 0..3 (not complete)
    for (let i = 0; i < Math.ceil(n / 3); i++) { q -= 1; if (q < 0) { q = 3; y -= 1; } out.unshift(`${y}-Q${q + 1}`); }
    return out;
  }
  for (let i = n; i >= 1; i--) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); out.push(d.toISOString().slice(0, 7)); }
  return out;
}

const round2 = (x) => Math.round(x * 100) / 100;

// run(input) -> a check result (the server's runCheck); throws CheckError for periods we hold no history for
export function renewalPack({ vendor, plan, spend, card, run, now = new Date() }) {
  const p = (plan && card.plans.find((x) => x.plan === plan)) || card.plans[0];
  const periods = lastPeriods(p.period, 12, now);
  const rows = [];
  for (const period of periods) {
    try {
      const r = run({ vendor, plan: p.plan, period, spend, mode: 'upper', now });
      const s = r.services.reduce((a, b) => (b.credit_pct > a.credit_pct || (b.credit_pct === a.credit_pct && b.uptime_pct < a.uptime_pct) ? b : a));
      rows.push({
        period, code: r.code, missed: r.owed_services.length > 0, worst_service: s.service, uptime_pct: s.uptime_pct, threshold_pct: s.threshold_pct,
        covered_minutes: r.services.reduce((t, x) => t + x.covered_minutes, 0), credit_pct: s.credit_pct, credit_usd: r.credit_usd_total,
        claim_open: r.code === 'OWED', last_day: r.last_day || null, counted_incidents: r.services.reduce((t, x) => t + x.incidents.filter((i) => i.in_scope).length, 0),
      });
    } catch (e) { rows.push({ period, code: e.code || 'ERROR', note: e.message }); }
  }
  const held = rows.filter((r) => !r.note);
  const missed = held.filter((r) => r.missed);
  const sum = (xs) => (xs.every((r) => r.credit_usd != null) ? round2(xs.reduce((t, r) => t + r.credit_usd, 0)) : null);
  const stillOpen = missed.filter((r) => r.claim_open), closed = missed.filter((r) => r.code === 'WINDOW_CLOSED');
  const minutes = held.reduce((t, r) => t + r.covered_minutes, 0);

  // what the contract says, next to what the year shows
  const points = [];
  const c = p.claim || {};
  const windowDays = c.days_after_period_end ?? c.days_after_eligible ?? c.days_after_breach ?? c.days_after_incident;
  if (p.customer_must_request !== false) {
    points.push({ clause: 'Credits are paid only if you ask', quote: c.quote || null,
      year: closed.length ? `${closed.length} of the ${missed.length} missed ${p.period === 'quarter' ? 'quarters' : 'months'} are past their claim window${sum(closed) != null ? `: if they were not claimed, $${sum(closed).toFixed(2)} can no longer be recovered` : ''}.` : missed.length ? `All ${missed.length} missed ${p.period === 'quarter' ? 'quarters' : 'months'} can still be claimed.` : 'No missed period this year.',
      ask: 'Ask for credits applied automatically when the vendor\'s own status records show the miss.' });
  }
  if (windowDays != null) {
    points.push({ clause: `${windowDays}-day window to claim`, quote: c.quote || null,
      year: closed.length ? `${closed.length} missed ${p.period === 'quarter' ? 'quarters' : 'months'} this year are now past this window.` : missed.length ? 'Every missed period this year is still inside the window.' : 'No claim was needed this year.',
      ask: windowDays < 60 ? 'Ask for at least 60 days from the end of the period.' : 'The window is already long; keep it.' });
  } else if (c.deadline_unstated) {
    points.push({ clause: 'No stated window to claim', quote: null, year: 'The SLA does not say how long you have.', ask: 'Ask for the window to be written down, so a late claim cannot be refused.' });
  }
  if (p.cap) points.push({ clause: `Credits capped at ${p.cap.pct_of_fee}% of the fee`, quote: p.cap.quote, year: missed.some((r) => r.credit_pct >= p.cap.pct_of_fee) ? 'The cap was reached in at least one period this year.' : 'The cap was not reached this year.', ask: 'Keep or raise the cap if the worst month came close to it.' });
  const s0 = p.services[0];
  const worst = held.length ? held.reduce((a, b) => (b.uptime_pct < a.uptime_pct ? b : a)) : null;
  if (s0) points.push({ clause: `Promise of ${s0.threshold_pct}% uptime`, quote: s0.threshold_quote,
    year: worst ? `Worst ${p.period}: ${worst.period}, ${worst.uptime_pct}% on ${worst.worst_service}. ${missed.length} of ${held.length} ${p.period === 'quarter' ? 'quarters' : 'months'} below the promise.` : 'No history held for this year.',
    ask: missed.length >= 3 ? 'The promise was missed often: ask for a higher credit at the first tier, or a right to leave after repeated misses.' : 'Hold the promise at renewal; do not accept a lower number.' });
  if (s0?.scope_quote) points.push({ clause: 'What counts as down', quote: s0.scope_quote, year: `Only these services count; ${held.reduce((t, r) => t + (r.counted_incidents || 0), 0)} incidents were counted this year.`, ask: 'Check every service you rely on is listed; ask for the missing ones to be added.' });
  const changes = (card.sla_texts || []).flatMap((t) => (t.history || []).map((h) => h.replaced)).filter(Boolean);
  if (changes.length) points.push({ clause: 'The SLA page changed', quote: null, year: `The vendor's SLA text changed on ${changes.join(', ')}; the terms quoted here are the current ones.`, ask: 'Ask for the SLA version at signing to be fixed in the contract.' });

  return {
    vendor: card.vendor, vendor_name: card.name, plan: p.plan, plan_label: p.label, period_kind: p.period, sla_url: card.sla_url, spend: spend ?? null,
    from: periods[0], to: periods[periods.length - 1], made_at: now.toISOString(),
    summary: {
      periods_held: held.length, periods_missed: missed.length, covered_minutes: round2(minutes),
      credits_usd: sum(missed), still_claimable_usd: sum(stillOpen), lost_usd: sum(closed),
      still_claimable: stillOpen.map((r) => ({ period: r.period, last_day: r.last_day, credit_usd: r.credit_usd })),
    },
    rows, points,
  };
}

export { MONTH };
