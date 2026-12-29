# Security

## What MONEY OWED never does

- **It never sends a claim.** It drafts the claim, and you send it yourself.
- **It never pays a vendor.** `moneyowed prepay` answers PAY, DO NOT PAY or HOLD (exit 0, 3 or 4), and your own payment step decides what to do.
- **It never lets a bought answer decide a result.** Verdicts, credits and deadlines come from the vendor's own records and SLA text. Answers bought on Telegraph are shown beside the result as second opinions.

## Keys

- Keys are read only from the environment or a `.env` file. `.env` is in `.gitignore`, and the repository holds no keys.
- `moneyowed readiness` fails if a `.env` file is tracked by git, and warns if it can be read by other users (it should be `chmod 600`).
- Each wallet should hold only what answers need. At $0.01 an answer, a few dollars of USDC is a long run. See [MAINNET.md](MAINNET.md).

## Spending

Five limits apply before anything is signed: which network (`MONEYOWED_NETWORK`), price per answer (`MONEYOWED_MAX_ASK_USD`), per visitor per day, whole service per day, and the agent tools' daily cap. A refused or capped ask is recorded with the reason and is never retried in the background. The defaults and what each limit does are in [MAINNET.md](MAINNET.md#what-protects-the-money).

## Uptime and API health checks

These checks fetch a URL that someone else gives. Private and internal addresses are refused before any connection is made: loopback, private ranges, link-local (including cloud metadata at 169.254.169.254), and IPv4-mapped IPv6 forms of all of these. A host name that resolves to such an address is refused too (`src/probe.js`, tested in `test/probe.test.js`).

## Miners that open a connection or read pasted text

- The certificate, site header and revocation list checks (miners 7771 and 7775) resolve the host first and refuse private and internal addresses, as above.
- A key or password found in pasted code is never repeated in the answer.
- A full card number or IBAN is masked in the answer. Only an IBAN's bank code is looked up elsewhere, never the account number.
- Pasted text is cut at a fixed length and read with patterns of limited reach, so that a crafted question cannot hold up the server. The tests check this.
- For each miner call the app's database keeps which miner was asked, the outcome and the time it took, not the question. A question sent by GET is part of the web address, which a web server in front may log, so send private text by POST.

## Records and proofs

- Every vendor record is archived with its SHA-256 hash, and every SLA text a rule card quotes is pinned by its hash.
- When a vendor changes its SLA page, the card is re-pinned only if every quoted term is still in the new text. Otherwise that vendor stops with TERMS_CHANGED until the card is checked by hand.
- Every result has a proof file that anyone can recompute offline with `moneyowed verify`. Changing one number in it makes the check fail.
- Selling checks over x402: a payment is verified before the check runs and settled only after the result is saved, so a buyer never pays for an error; an input we cannot answer is refused before any price. The server only receives payments; it holds no buyer's key and signs nothing for them.
- Each proof file's fingerprint is written to Solana in a memo when the check is made, and the file is kept exactly as stamped. If a vendor later edits its status history, `moneyowed verify proof.json --stamp <transaction>` shows that this exact file existed at that block time.
- Every Telegraph purchase is stored with the question's hash, the answer's hash, the miner, the price and the payment transaction or receipt.

## Visitors

Each visitor's spending is tracked by their address, and checks are rate-limited per address at the web server. The site has no accounts and keeps no emails, passwords or card details.

## Reporting a problem

Please open a private security advisory on this repository (Security tab, "Report a vulnerability"), or an issue if the problem is not sensitive. Include the steps that reproduce it.
