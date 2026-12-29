# Runbook

How to run MONEY OWED, see that it is healthy, and fix the usual problems.

## What runs

| Part | Command | When |
|---|---|---|
| Web app, API and miner endpoints | `npm start` | always on. Strike is probed once a minute inside this process. |
| Telegram bot | `npm run bot` | always on, if `TELEGRAM_BOT_TOKEN` is set |
| New incidents and the year view | `npm run refresh` | every hour |
| SLA text check | `node scripts/sla-sync.js --check` | once a day |
| Provider status records (miners 7141, 7142) | `node scripts/status-build.js --collect --recent` | every hour |
| Supplier links (miner 7116) | `node scripts/links-austender.js; node scripts/links-documents.js` | once a day |
| Sanctions lists (miner 7761) | `node src/sanctionsbuild.js data/sanctions` | twice a day |
| UK company register (miner 7765) | `python3 src/ukregister.py data/registry` | on the 3rd, 6th and 9th of each month |
| Card and routing number lists (miner 7780) | `node src/paybuild.js data/payment` | once; the sources no longer change |
| Threat lists (miners 7776, 7777) | none: fetched at a question and kept in `data/ipfeeds` and `data/linkfeeds` | every 1 to 12 hours, by list |
| Company link quotes (miner 7116) | `node scripts/links-check.js` | by hand, after editing `links/companies.json` |

On our server these run as systemd services (web, bot) and timers (refresh and status records hourly, SLA check and supplier links daily, sanctions lists twice a day, the UK register monthly). Plain cron works too.

## Is it healthy?

- `GET /health` returns `ok`, the method version, whether Telegraph buying is on, the wallet, today's spend and when each vendor was last collected. A `collected_at` more than a few hours old means the refresh has stopped.
- `moneyowed readiness` checks the network, the limits, the keys and the Solana balance, without paying anything.
- `npm test` should pass in full before any deploy.

## When something goes wrong

| What you see | Why | What to do |
|---|---|---|
| Second opinions say "not answered" or "no figure" | The Telegraph node or a miner failed | Nothing: the result still comes from the vendor's records, and a failed answer isn't charged. If every ask fails, check `TELEGRAPH_NODE` with `moneyowed readiness`. |
| Answers paid through escrow, with `solana_error` or `base_error` recorded | That chain's payment was not accepted | Run `moneyowed readiness`. Usually the payer is out of USDC: top up from faucet.circle.com (Solana devnet or Base Sepolia). |
| `Spending limit` on a check | A daily limit was reached | It resets at 00:00 UTC. Raise `LIMIT_DAILY_USD` or `LIMIT_PER_USER_USD` only deliberately. |
| `refused: ... above the $0.05 limit per answer` | The node's price went up | Confirm the new price, then raise `MONEYOWED_MAX_ASK_USD`. |
| `refused: ... testnet only` (or `mainnet only`) | The node offers a different network than this setup pays on | Check `MONEYOWED_NETWORK`. See [MAINNET.md](MAINNET.md). |
| `sla-sync` prints `STOPPED <vendor>` and checks show TERMS_CHANGED | The vendor changed its SLA page and a quoted term is gone | Read the new SLA text, update `cards/<vendor>.json`, run `node scripts/check-cards.js`, then deploy the card. Proofs made earlier still verify, because each proof file carries the card and SLA text it was made with. |
| `collect.err.log` has errors for one vendor | Its status page changed or was down | Earlier records are kept. Run `node scripts/collect.js <vendor>` again later, and if the page format changed, fix its source in `src/sources/`. |
| A check page has no Solana stamp line | The stamp failed or stamping is off | `GET /check/<id>.json` shows `stamp.error`. Usually the stamping wallet is out of SOL: `moneyowed readiness` shows its balance. |
| An agent's x402 payment is answered with 402 again | The facilitator refused or failed to settle it | The 402 body's `error` says why. `invalid_exact_svm_recipient_ata_missing` means the Solana wallet being paid has no USDC account yet: send it any USDC once. Set `PUBLIC_URL` so offers name the public address. |
| A miner's answer says a list or register was "not read" | That source did not answer | Nothing: the answer names the gap and claims nothing from it. If it lasts, open the source's address by hand. |
| `/miner/sanctions` gives an old date | A list arrived much shorter than before and was refused | The last full copy is in use. Run `node src/sanctionsbuild.js data/sanctions` and read its message. |
| `/miner/payment-number` says a list could not be read | `data/payment` is missing | Run `node src/paybuild.js data/payment`, then restart the web service. |
| `database is locked` | Two processes wrote at once | Writers wait up to 5 s. Restart the web and the bot one after the other, not together. |

## Deploy and roll back

1. `npm test` passes, and `moneyowed readiness` says READY.
2. Back up what you're replacing: `tar czf moneyowed-src.bak-<date>.tgz src scripts cards`.
3. Copy the new files, run `npm ci --omit=dev` if `package-lock.json` changed, and restart the web and the bot.
4. Check: `GET /health`, one check page in a browser (desktop and phone width), and `moneyowed verify` on its proof file.
5. To roll back, unpack the backup over the same folders and restart.

## What to back up

- `data/moneyowed.sqlite`: checks, purchases, claims and watches.
- `data/incidents/`: the archived vendor records with their hashes. Proof files refer to these.
- `data/proofs/`: each check's proof file exactly as its fingerprint was stamped on Solana. A file rebuilt later would carry a new time and no longer match its stamp.
- `cards/` and `data/sla/`: the rule cards and the SLA texts they quote.
