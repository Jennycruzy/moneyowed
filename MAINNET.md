# Running MONEY OWED with real money

MONEY OWED already works on real data. The vendor status histories, the SLA texts it quotes and the credits it finds are all live and public: when it says Bitbucket owes you $200 for November, that is real money the vendor owes. The only part that runs on test money is the payment for Telegraph answers, because Telegraph's node offers test networks today.

## Already run on mainnet

On 4 Dec 2026 a copy of the server ran with `MONEYOWED_NETWORK=mainnet` and `X402_FACILITATOR=https://facilitator.payai.network`, and everything MONEY OWED does with money ran on mainnet with real USDC:

| What | Chain | Transaction |
|---|---|---|
| A check sold over x402 for $0.05 USDC (Bitbucket, November 2026, OWED) | Solana mainnet | [payment](https://explorer.solana.com/tx/WGzZ6RwStkvgsafh2XnVWgHcYxhie1Q96HDVBFMuJ1J5gfykvBPFjkQhbdfddmKqgFT2E3vp55kiTsEabGByLtC), [proof stamp](https://explorer.solana.com/tx/42SvAgDQ1GZqsc8GiternrZNdCo1Vvsf7EYdvktpQYFWDYQkhjwUE66raryAoPJMjX7X4DnWLmN9BrgZiSQBEuXi) |
| The same check sold for $0.05 USDC | Base mainnet | [payment](https://basescan.org/tx/0xd6351a474aab3abf681627a1090ee8cc33c078931998f490d5fe658612ad8fab), [proof stamp](https://explorer.solana.com/tx/63uhm9UAKQe2vQkrQUN25mydvXwSUMWK6LpY92PQYd1dzCTf8jXKWjHdQk6CgYNXK57qzH7qQ4jiXDt5MeapM5M1) |
| A vendor bill paid in USDC, read from its transaction: 0.30 USDC, credit 0.03 USDC back to the paying wallet | Base mainnet | [bill](https://basescan.org/tx/0x4ca6b8aa122092a062da634ae01e01b40728fcd8b8c0ff86ccdb06af86c01daf), [proof stamp](https://explorer.solana.com/tx/4hcpB9koYKALdWmMMJx2PA6bcqCCEquBgM7HrHN51jADkSjBebc3FncnyycW6ouh5nB5a4PiqDBiP6YdY3ovaLcz) |

On 7 Dec 2026 a mainnet check's proof stamp went through [Steady](https://steady.jdollar.site) first: the stamp was signed, Steady tried it on Solana mainnet without sending it (verdict `caution`, only because it does not list the Memo program; it changes nothing but the 0.000005 SOL fee), and only then was it sent. Check [P18Q0z2a](https://explorer.solana.com/tx/4gaYrjAE13UznjJZbXfArg9bJXKtpkJ7mXMsnQXqv2p9A5wAiaopHNRZuMUMaGbivp36aqKRZou6hfUecPv6iw3V) (Bitbucket, November 2026, OWED $200): [proof file](evidence/mainnet/P18Q0z2a.proof.json), and [Steady's signed verdict](evidence/mainnet/P18Q0z2a.steady.json), which Steady's own `POST /verify` reports as valid and from Steady.

The proof files and the run record are in [evidence/mainnet](evidence/mainnet); `node scripts/judge.mjs` recomputes each proof, matches it to its Solana mainnet stamp and reads each payment from the chain. Each sale took under 3 seconds, and the facilitator paid the network fee, so the buyer needed only USDC.

To sell on mainnet yourself: set `MONEYOWED_NETWORK=mainnet` and a facilitator that settles mainnet (`X402_FACILITATOR`), make sure the receiving Solana wallet already holds a USDC account, and give the stamping wallet a little SOL (a stamp costs about 0.000005 SOL).

## Checking a setup

`moneyowed readiness` checks a setup before it spends anything. It signs nothing and pays nothing:

```
$ moneyowed readiness
Readiness for testnet (nothing is signed or paid):
  ok   Network setting: pays on testnet only (default); offers on any other network are refused before signing
  ok   Spending limits: $0.05 per answer (default), $0.20 per visitor per day (default), $3.00 whole service per day (default), $0.10 agent tools per day (default)
  ok   Telegraph node: https://devnode.telegraphprotocol.com/engine offers: Base Sepolia (exact, testnet); Solana devnet (exact, testnet); Ethereum Sepolia (escrow, testnet)
  ok   Payment network: Base Sepolia, Solana devnet, Ethereum Sepolia can be paid on testnet
  ok   Price per answer: $0.01 on Base Sepolia, $0.01 on Solana devnet, $0.01 on Ethereum Sepolia; limit $0.05
  ok   Telegraph key: escrow wallet 0x2d87…
  ok   Solana key: payer 6Y1dgKhpGjf13d46i7YMFgFzXmwtVrEpbCuJxbmTUg5x
  ok   Solana balance: 19.78 USDC: about 1978 answers at $0.01
  ok   Key file: /srv/moneyowed/.env is private (mode 600)

READY for testnet.
```

It exits 0 when ready and 1 when not, so a deploy script can stop on it. `--json` gives the same checks as JSON.

## What protects the money

| Guard | Setting | Default | What happens |
|---|---|---|---|
| Which money | `MONEYOWED_NETWORK` | `testnet` | Offers on the other kind of network are refused before anything is signed. A test setup can never spend real USDC, and a mainnet setup never sends buyers' questions through a test network. |
| Price per answer | `MONEYOWED_MAX_ASK_USD` | `$0.05` | If the node asks more for one answer, the ask is refused and recorded, and nothing is signed. |
| Per visitor per day | `LIMIT_PER_USER_USD` | `$0.20` | Each visitor's address has its own daily budget. |
| Whole service per day | `LIMIT_DAILY_USD` | `$3.00` | Spending stops for the day once it is reached. |
| Agent tools per day | `MONEYOWED_TELEGRAPH_DAY_USD` | `$0.10` | Caps the MCP tool `ask_telegraph` and `resolve --telegraph 1`. |
| Agent watch | `moneyowed watch budget` | `$0.05` a run, `$0.20` a month | The weekly watch in OpenClaw or Hermes stops buying once its budget is spent. |

When a limit is reached, the check still finishes from the vendor's own records. The page says the second opinions stopped at the limit, and nothing is queued to be paid later.

Bought answers never decide anything. The verdict, the credit and the last day to claim come only from the vendor's own records and contract, so a wrong or missing answer can't change what you are owed.

## Moving the Telegraph answers to real money

1. **Wait for a mainnet offer.** Run `MONEYOWED_NETWORK=mainnet moneyowed readiness`. Until Telegraph's node offers a mainnet payment, the "Payment network" line fails and says to stay on testnet. Nothing else needs to change.
2. **Use wallets that hold only what answers need.** Give the escrow key (`TELEGRAPH_PRIVATE_KEY`), the Solana payer (`SOLANA_PRIVATE_KEY`) and the Base payer (`BASE_PRIVATE_KEY`) a small float: at $0.01 an answer, $10 covers about 1,000 answers. Keep them out of any wallet that holds other funds.
3. **Set every limit yourself.** On mainnet, readiness warns about any limit still at its default.
4. **Fund in USDC.** On Solana and on Base the facilitator pays the network fee, so each payer needs only USDC. `TELEGRAPH_PAY=solana,base` pays on whichever chain is funded, in that order, with escrow last. Readiness reads each balance and says how many answers it covers.
5. **Run `moneyowed readiness` until it says READY for mainnet**, then make one check and open its payment link before you open the service to anyone.
6. **Watch the spend.** `GET /health` shows the wallet and today's spend, and every purchase is in the `purchases` table with its miner, price, answer hash and transaction.

## Who pays what

- **The buyer of a check** pays nothing to MONEY OWED for a check on the website. The answers it buys from Telegraph miners cost about $0.01 each, inside the limits above.
- **The vendor** pays the credit to the customer, as account credit, under its own SLA. MONEY OWED never touches that money and never sends a claim. It drafts the claim, and the customer sends it.
- **Our miner** is paid by Telegraph buyers for its answers, through Telegraph's own payment flow.

## What it keeps about you

A check stores the vendor, plan, period, regions and the bill amount you typed, plus the result and the answers bought for it. Cloud bill exports (`moneyowed bill`) are read on your own machine and never uploaded. The service keeps no accounts, emails or card details.
