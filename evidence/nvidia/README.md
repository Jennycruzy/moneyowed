# NVIDIA models against the MONEY OWED rules engine

**Question:** can an NVIDIA-hosted model read a vendor's incident records and SLA and decide whether a service credit is owed, as well as the MONEY OWED rules engine?

Run on 30 Nov 2026 through NVIDIA's API (`integrate.api.nvidia.com`).

## Result

120 service-periods (a service in one vendor's month or quarter), each counted by hand before any model answered. Each one is marked on three things: the verdict (owed or not), the credit tier, and the outage minutes (within 5%, or within 5 minutes under 100).

| | Verdict right | Credit tier right | Minutes right | All three right | Owed credits caught | Said owed when not | Median / p90 seconds per question | Cost per question |
|---|---|---|---|---|---|---|---|---|
| **MONEY OWED rules engine** | **120** | **120** | **120** | **120 / 120** | **10 of 10** | **0** | no model call | $0 |
| Nemotron 3 Ultra 550B (`nvidia/nemotron-3-ultra-550b-a55b`) | 116 | 116 | 116 | 116 / 120 | 8 of 10 | 1 | 41.9 / 99.2 | $0.0057 |
| Nemotron 3.5 Lightning 30B (`nvidia/nemotron-3.5-lightning-30b-a3b`) | 111 | 110 | 111 | 110 / 120 | 6 of 10 | 1 | 50.2 / 135.9 | $0.0018 |
| Nemotron 3.5 Bolt E4B (`nvidia/nemotron-3.5-bolt-e4b`) | 75 | 70 | 61 | 61 / 120 | 9 of 10 | 4 | 0.6 / 2.5 | no public price |

Cost per question is the tokens used times the model's public per-token price on OpenRouter (read 30 Nov 2026, in [prices.json](prices.json)). Ultra 550B used 96,699 prompt and 82,995 completion tokens over its 40 questions, Lightning 30B 112,370 and 310,838, Bolt E4B 105,838 and 3,217.

**What it means for MONEY OWED.** The largest NVIDIA model gets most periods right but misses 2 of the 10 credits that were owed, takes 40 seconds to 2 minutes per vendor-period, and costs money on every question. The small model answers in under a second but marks credits owed that were not, and gets the minutes right on half the periods. A wrong "owed" sends a claim the vendor will refuse; a missed one loses the money. So the decision stays in plain code that reads the vendor's own records, and every number it gives can be re-checked offline from the proof file.

### By sample

The 120 service-periods come from two samples drawn with fixed seeds. The second (57 service-periods) was drawn after the engine was final.

| | Sample 1 (63): verdict / tier / minutes | Sample 2 (57): verdict / tier / minutes |
|---|---|---|
| Rules engine | 63 / 63 / 63 | 57 / 57 / 57 |
| Ultra 550B | 59 / 59 / 59 | 57 / 57 / 57 |
| Lightning 30B | 55 / 55 / 55 | 56 / 55 / 56 |
| Bolt E4B | 39 / 36 / 30 | 36 / 34 / 31 |

## Re-run it

The questions, the hand count, the prompt and a scorer are published in [../bench](../bench): `node scripts/model-bench.js --score evidence/nvidia/answers/nvidia_nemotron-3-ultra-550b-a55b.jsonl` re-scores this run with no key, and `--model <id> --base https://integrate.api.nvidia.com/v1` runs any NVIDIA-hosted model on the same 40 questions.

## How it was run

- **Questions:** 40, one per vendor-period, covering the 120 service-periods (GitHub, Atlassian, Vercel, Sanity, Prisma, Buildkite, Mailgun, Twilio, DigitalOcean, AWS, Google Cloud and others).
- **What each model got:** the same incident printout the hand count was read from (the vendor's own status records for the period), each service's promise, credit tiers and covered parts copied from its [rule card](../../cards), and the counting rules below as the system prompt.
- **Settings:** temperature 0, up to 16,000 output tokens, one ask per vendor-period, one retry only on a transport error, HTTP 429 or 5xx. Ultra 550B got no answer on 2 of 40 questions after the retry; per the rules written before the run, a missing or unreadable answer counts as wrong on all three marks.
- **Fixed before the first answer:** the items, the prompt, the marks and the models. One counted run; the prompt was not changed after any answer was read.
- **Engine row:** the engine's recorded answers on the same 120 service-periods.

Every model answer is in [answers/](answers) (one JSON line per question: the model's text, token usage, seconds and finish reason). The scores are in [result.json](result.json).

### The system prompt, word for word

```
You decide whether a software vendor owes a service credit under its SLA for one period.
Count downtime minutes per service using ONLY these rules:
STATUS-PAGE VENDORS
- A part is covered if it is in the service's covered list: "components" by exact name, "groups" by the group name
  shown in [brackets], "name_patterns" by regex on the part name; "exclude_name_patterns" removes a part.
  Lines starting "- ... NOT COVERED" are incidents on parts that are not covered: they count 0.
- Count only the time a covered part was marked partial_outage or major_outage in the incident updates: from the update
  that set the outage status to the next update that set that part to another status (or the incident end).
  degraded_performance, under_maintenance and scheduled maintenance (sched=True) count 0.
- Only if an incident carries no part status at all, and impact is major or critical, count the whole incident window.
- Clip to the period. Merge overlaps: a minute counts once per service even if several parts or incidents cover it.
AWS: count only windows where the service key in a listed region (or the global service, e.g. cloudfront) is at
  status 3 (service disruption). Status 1 and 2 count 0. Other regions count 0.
GOOGLE CLOUD: count only incidents labelled SERVICE_OUTAGE that name the product and a listed region (or global /
  multi-region). SERVICE_DISRUPTION counts 0.
AZURE: count only when the customer-impact statement (first two sentences of "What happened") says the service was
  unavailable / down / failed / could not be used in a listed region. Latency, intermittent errors on management
  operations, or other regions count 0.
CLOUDS (AWS, Google, Azure): give each service's WORST listed region.
THEN: period_minutes = minutes in the period (UTC). uptime_pct = 100 * (1 - covered_minutes / period_minutes).
owed = uptime_pct < threshold_pct. credit_pct: from the tier whose range holds uptime_pct (0 if not owed);
for "pro_rata": credit_pct = covered_minutes / period_minutes * 100 (3 decimals);
for "per_block": credit_pct = credit_pct_per_block * number of whole block_minutes blocks of downtime beyond free_pct.
Answer with ONE JSON object only, no other text:
{"services":[{"service":"<exact name>","covered_minutes":<number>,"uptime_pct":<number>,"owed":<true|false>,"credit_pct":<number>}]}
```
