# Mission 09, Personal Agent: a heartbeat that knows what you are owed

**Who it is for:** anyone who runs a personal or self-hosted agent (OpenClaw, Hermes, or plain cron) and pays for software with an uptime promise.

**The loop:** once a week the agent checks every vendor you pay, for the month still running and the two before it. It buys fresh Telegraph answers only when something new is owed, inside a per-run and per-month budget, logs every purchase, and messages you only when money is owed, a claim window is closing, a saved answer has gone stale, or the SLA terms changed. It drafts the claim; it never sends anything for you.

**Route 1 (heartbeat with wallet and market)** is the weekly watch below. **Route 2 (assistant publishes a skill)**: the same engine is registered on Telegraph as miner 6198 (listed as 2611217 until 3 Dec), and other agents pay for it: 55 paid asks from 13 wallets that are not ours ([list with signal hashes](../telegraph/independent-buyers.json)).

## The five runs, recorded on 1 Dec 2026 against live Telegraph (testnet)

Each run used a fresh agent home (`MONEYOWED_HOME`) watching Bitbucket Premium on a $2,000 monthly bill. Bitbucket missed its 99.9% promise in November 2026 (99.3618%), so $200 is owed until 15 Dec 2026.

| # | Case | What the agent did | Spent | Transcript |
|---|---|---|---|---|
| 1 | New credit | Messaged the $200, the last day to claim and the claim command; bought 5 answers. One SLA miner disagreed and is shown as disagreeing; one ask failed and was not charged | $0.05 | [1-new-credit.txt](1-new-credit.txt) |
| 2 | Nothing new | Printed only the scheduler's silent token; the earlier answers were reused, nothing bought | $0 | [2-nothing-new.txt](2-nothing-new.txt) |
| 3 | Stale saved answer | The saved answer said $120 from 24 Nov ([how it was made stale](3-stale-setup.txt)); the agent re-checked, said what changed, and bought fresh answers once | $0.05 | [3-stale-answer.txt](3-stale-answer.txt) |
| 4 | No budget | Budget set to $0: the credit is still reported, nothing is bought, and the message says why | $0 | [4-no-budget.txt](4-no-budget.txt) |
| 5 | Failed payment | A new key with no test USDC in escrow: all 6 asks refused with "payment required", none charged, the agent says so and still reports the credit | $0 | [5-failed-payment.txt](5-failed-payment.txt) |

Every purchase of runs 1 to 3 (miner, intent, cost, status, answer hash) is in [watch-state-after-runs.json](watch-state-after-runs.json). Runs 1 and 3 each sent 6 asks to 5 different miners: 5 paid, 1 refused and not charged.

**Conflicting answers:** in runs 1 and 3, 1 of 3 paid SLA answers agreed the promise was missed, 1 said it was met and 1 gave no verdict. The decision does not move: it comes from Bitbucket's own incident records and SLA, and anyone can recompute it offline from the proof file linked in the message.

**Permission for external effects:** the agent only reads and buys answers within the budget you set. The claim is a draft (`moneyowed claim <id>`); you send it.

## Reproduce it

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed && npm install
export MONEYOWED_HOME=$(mktemp -d)
node bin/moneyowed.js watch add bitbucket --plan premium --spend 2000
node bin/moneyowed.js watch run                       # no key: the credit, nothing bought
echo 'TELEGRAPH_PRIVATE_KEY=0x...' > $MONEYOWED_HOME/.env  # a Sepolia test key with test USDC in Telegraph escrow
node bin/moneyowed.js watch budget --run 0.05 --month 0.20
node bin/moneyowed.js watch run                       # buys the answers on a new credit
node bin/moneyowed.js watch run --silent-token NO_REPLY   # nothing new: NO_REPLY
```

Inside an agent: `agents/install.sh openclaw` (or `hermes`, or `cron`) adds the skill and the weekly job ([set-up](../../README.md#inside-your-agent-openclaw-and-hermes)). The five cases are also unit tests: `npm test` (test/watch.test.js, "mission 09").
