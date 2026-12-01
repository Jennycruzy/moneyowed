# Re-run the model test yourself

The same test the [NVIDIA](../nvidia) and [Tencent](../tencent) write-ups report, packaged so anyone can run it on any model with an OpenAI-compatible chat API and get the same marks. Run it again when a provider ships a new model, and compare the cost of each correct decision.

- [questions.jsonl](questions.jsonl): 40 questions, one per vendor-period, covering 120 service-periods. Each line has the exact question a model is sent (the service's promise, credit tiers and covered parts from its [rule card](../../cards), and the vendor's own incident records for the period), the hand count (`truth`) and the engine's recorded answer (`engine`).
- [rules.txt](rules.txt): the system prompt every model got, word for word.
- [../../scripts/model-bench.js](../../scripts/model-bench.js): sends each question once at temperature 0, saves every answer as it arrives, and scores them.

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed

# the engine's recorded answers against the hand count (no key)
node scripts/model-bench.js --engine

# re-score a published run (no key)
node scripts/model-bench.js --score evidence/nvidia/answers/nvidia_nemotron-3-ultra-550b-a55b.jsonl

# run a model: NVIDIA's API ...
MODEL_API_KEY=nvapi-... node scripts/model-bench.js --model nvidia/nemotron-3-ultra-550b-a55b --base https://integrate.api.nvidia.com/v1
# ... or anything on OpenRouter (Tencent Hunyuan here)
MODEL_API_KEY=sk-or-... node scripts/model-bench.js --model tencent/hy4-flash
```

Each service-period is marked on three things: the verdict (owed or not), the credit tier, and the outage minutes (within 5 minutes under 100, otherwise within 5%). A question with no readable answer counts as wrong on all three. The score also gives owed credits caught, "owed" said when nothing was owed, the median seconds per question, and, when the API reports cost (OpenRouter does), the total cost and the cost per service-period fully right.

## What it shows so far

| | All three right (of 120) | Owed caught (of 10) | Said owed when not | Median seconds | Cost per fully right period |
|---|---|---|---|---|---|
| **MONEY OWED rules engine** | **120** | **10** | **0** | no model call | $0 |
| Nemotron 3 Ultra 550B | 116 | 8 | 1 | 42 | $0.0020 (list price) |
| Tencent Hunyuan hy4-flash | 114 | 8 | 3 | 8 | $0.00025 |
| Nemotron 3.5 Lightning 30B | 110 | 6 | 1 | 51 | $0.00064 (list price) |
| Tencent Hunyuan hy4 (reasoning on; 17 of 40 questions unanswered) | 62 | 1 | 0 | 70 | $0.011 |
| Nemotron 3.5 Bolt E4B | 61 | 9 | 4 | 0.6 | no public price |

NVIDIA costs are tokens times OpenRouter list prices on 30 Nov 2026 ([prices](../nvidia/prices.json)); Hunyuan costs are what OpenRouter charged for the run.

**What this is for.** A team deciding which model may handle a money decision needs the same questions, the same rules and the same marks every time a model changes, plus what each right answer costs. No model so far catches every owed credit without also claiming credits that were not owed, so in MONEY OWED the decision stays in code and models do the reading and the writing ([how that works with Hunyuan](../tencent)).
