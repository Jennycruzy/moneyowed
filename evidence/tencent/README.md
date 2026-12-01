# Customer resolution with Tencent Hunyuan

**The job:** a support team gets "your service was down, we want money back". Someone has to work out whether the customer is entitled to a credit under the written SLA, how much, by when, and then answer the customer. MONEY OWED does it with Tencent Hunyuan doing the reading and the writing, and plain code doing the deciding.

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed && npm install
export OPENROUTER_API_KEY=sk-or-...
node bin/moneyowed.js resolve "Jira was down a lot in June 2026. We are on Jira Premium and pay 12,000 USD a year. Do we get anything back?"
```

## How a request is resolved

1. **Hunyuan reads the message** into vendor, plan, period, bill, regions and customer name, choosing only from the vendors and plans MONEY OWED covers. A yearly bill is turned into the bill for the SLA's period.
2. **Code checks the reading.** The vendor and plan must be on the list; a plan named in the message is matched even if the model leaves it out; "last month" and "last quarter" are worked out from the date in code; a cloud region must be one the vendor lists. Anything missing becomes `NEED_INFO` with the question to ask the customer.
3. **MONEY OWED decides** from the vendor's own incident records and SLA: `ENTITLED` (amount and last day to claim), `NOT_ENTITLED`, `WINDOW_CLOSED`, `PERIOD_OPEN`, `NO_SLA` (with the vendor's sentence) or `NOT_COVERED`. For a vendor it does not cover, `--telegraph 1` buys a second source from Telegraph's ranked miners.
4. **Hunyuan writes the reply** from the decision only. Code then checks every number and date in the reply against the decision; a reply with any other number is replaced by fixed text.

## Measured on 24 customer messages

[cases.json](cases.json) holds 24 messages written the way customers write: yearly and quarterly bills, "last month", "last quarter", a plan with no SLA, vendors MONEY OWED does not cover, a message with no month, and three clouds with regions. Each case's right answer was written down before the first run: the fields the message gives, checked by MONEY OWED, or the decision itself for the no-SLA, not-covered and missing-month cases. [../../scripts/resolve-eval.js](../../scripts/resolve-eval.js) scores a run: the decision, the credit in dollars and the last day to claim must all match.

| Model (via OpenRouter, reasoning off) | Resolved right | Replies kept / replaced for a number | Cost per case | Median seconds | File |
|---|---|---|---|---|---|
| Hunyuan `tencent/hy4` | **24 / 24** | 23 / 1 | $0.00064 | 4.9 | [result-hy4.json](result-hy4.json) |
| Hunyuan `tencent/hy4-flash` | **24 / 24** | 24 / 0 | $0.00009 | 4.8 | [result-hy4-flash.json](result-hy4-flash.json) |

The one replaced reply (case 21, Zoom) repeated "October 2026" from the customer's message for a vendor MONEY OWED does not cover; the decision held no date, so the fixed reply went out instead.

**Every run, including the ones that found problems.** Each problem was fixed in code, not by changing a case or its answer:

| Run | Result | What it found | Fix |
|---|---|---|---|
| hy4, first | 24 / 24, 1 reply replaced | the number check read the "1" in "us-central1" as a number | digits inside names are skipped; whole dates are checked as dates |
| hy4-flash, first ([run1-hy4-flash.json](run1-hy4-flash.json)) | 23 / 24 | case 16: the model read "last quarter" on 1 Dec 2026 as 2026-Q2 | relative periods are worked out in code |
| hy4, third ([run3-hy4.json](run3-hy4.json)) | 23 / 24 | case 7: the model left out "Jira Standard", so the answer asked which plan instead of saying it has no SLA | a plan named in the message is matched in code |
| hy4, hy4-flash, final | 24 / 24 each | | |

([run2-hy4.json](run2-hy4.json) and [run2-hy4-flash.json](run2-hy4-flash.json) are the runs in between, 24 / 24 each.) The whole set of runs cost $0.08.

## Why the decision is not left to the model

The same Hunyuan models were given the decision itself: the vendor's incident records, the rule card and the counting rules for the 120 hand-counted service-periods in the [model test](../bench), with no MONEY OWED engine.

| | All three right (of 120) | Owed caught (of 10) | Said owed when not | Median seconds | Cost for the 40 questions |
|---|---|---|---|---|---|
| MONEY OWED rules engine | **120** | **10** | **0** | no model call | $0 |
| Hunyuan hy4-flash, alone | 114 | 8 | 3 | 8 | $0.03 |
| Hunyuan hy4, alone (reasoning on) | 62 | 1 | 0 | 70 | $0.68 |

hy4 with reasoning on gave no answer to 17 of the 40 questions: 16 used the whole 16,000-token limit reasoning, and one call failed; per the test's rules a missing answer is wrong on all three marks. Every model answer is in [answers/](answers), and `node scripts/model-bench.js --score evidence/tencent/answers/tencent_hy4.jsonl` re-scores it. Alone, the model misses credits that were owed and claims some that were not: a wrong "entitled" pays money that was not owed, and a missed one sends a customer away who was owed. With MONEY OWED deciding and Hunyuan reading and writing, the same models resolved every test request right at under a tenth of a cent a case.

## Use it from an agent

The same flow is the `resolve_complaint` tool in the MCP server (`bin/moneyowed-mcp.js`), so a support agent built on Claude, Cursor, NeMo or any MCP client can call it. Any OpenAI-compatible endpoint works in place of OpenRouter: set `MONEYOWED_LLM_BASE`, `OPENROUTER_API_KEY` (the key for that endpoint) and `--model`.
