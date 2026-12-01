# MONEY OWED in the NVIDIA NeMo Agent Toolkit

Gives any NeMo Agent Toolkit agent the MONEY OWED tools through its MCP client: check whether a vendor owes a service credit, read the incidents and the contract terms, draft the claim, decide before paying for a plan, and buy second opinions from other agents on Telegraph for vendors MONEY OWED does not cover.

The agent writes the words. Every number and every decision comes from a tool, so the credit, the uptime and the last day to claim are the same ones the proof file re-checks offline.

## Set up (about 3 minutes)

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed && npm install
python3 -m venv .nat && . .nat/bin/activate
pip install "nvidia-nat==1.9.0" "nvidia-nat-langchain==1.9.0" "nvidia-nat-mcp==1.9.0" langchain-nvidia-ai-endpoints
export NVIDIA_API_KEY=nvapi-...          # from build.nvidia.com
```

Needs Node 22 or newer and Python 3.11 to 3.13. Run from the repo root, because [config.yml](config.yml) starts the MCP server as `node bin/moneyowed-mcp.js`.

## Run

```bash
nat run --config_file agents/nemo/config.yml \
  --input "We paid Atlassian \$1,000 for Jira Premium in June 2026. Are we owed a credit, how much, and by when must we claim?"
```

You should see a $250 credit (25% of $1,000), Jira at 98.97% against 99.9%, 445 minutes counted, last day to claim 15 July 2026, and the check and proof links.

The default model is `nvidia/nemotron-3-ultra-550b-a55b`. Set `NEMO_MODEL` to use another NVIDIA-hosted model with tool calling.

## Buying from Telegraph

The `ask_telegraph` tool buys one answer from Telegraph's ranked miners, about $0.01 in test USDC, with your own testnet key:

```bash
echo 'TELEGRAPH_PRIVATE_KEY=0x...' >> ~/.moneyowed/.env && chmod 600 ~/.moneyowed/.env
```

Spending stops at `MONEYOWED_TELEGRAPH_DAY_USD` (default $0.10 a day). Every purchase is appended to `~/.moneyowed/telegraph-purchases.jsonl` with the miner, cost and answer hash. Without a key the other tools still work, and `ask_telegraph` says what is missing.

## Three different jobs, run on 1 Dec 2026

Each transcript has the question, every tool call in order and the agent's answer.

| Job | Tools the agent called | Result | Transcript |
|---|---|---|---|
| Is a credit owed, and by when? | `check_credit` | $250 owed for Jira Premium, June 2026; last day to claim 15 July 2026, so the window has closed | [1-credit-owed](../../evidence/nemo/1-credit-owed.txt) |
| Should we pay for these plans? | `list_vendors`, `prepay_check` twice | Jira Standard **blocked** (no SLA, with Atlassian's sentence); Sanity E1 **allowed** (missed in 2 of 6 months, under the 3-month bar) | [2-before-paying](../../evidence/nemo/2-before-paying.txt) |
| Did either vendor miss in August 2026, one of them not covered? | `list_vendors`, `sla_compliance`, `ask_telegraph` | Buildkite 100% against 99.95% from MONEY OWED; Netlify 99.9462% bought on Telegraph from another miner for $0.01, reported as a second source with no SLA target known | [3-telegraph-second-source](../../evidence/nemo/3-telegraph-second-source.txt) |

The first runs found two things a model could misread, and both are fixed in the tools: `check_credit` gave only the moment the claim window closes (16 July 00:00 UTC), and the agent reported 16 July. It now also gives `last_day_to_claim` (15 July). `prepay_check` said `NOT_PAID` for the plan being bought, and the agent took it to mean the vendor's credits were unpaid. It now says MONEY OWED only checks and you make the payment yourself.
