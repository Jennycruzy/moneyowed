# MONEY OWED

**Your software vendors promise uptime in writing. When they miss it, they owe you a credit, but only if you ask in time. MONEY OWED finds those credits, proves each one incident by incident, and drafts the claim. It buys and sells the answers it needs on [Telegraph](https://telegraphprotocol.com).**

**New in Part 2: thirty-five miners, all active on Telegraph, for paying a supplier safely.** They answer what a buyer asks before, during and after a payment: is this supplier real, is it under sanctions, does the invoice tie out, is the payment request a fraud, did the transfer arrive. Every answer is worked out by plain code from public records or the figures in the question, with no language model.

| Result on Telegraph (last twelve scored rounds, to round 329, 1 Jan 2027) | Miners |
|---|---|
| **1st on its intent** | supplier links (of 17), provider record (of 19), outage history (of 17), SEC filings (of 39), CVE record (of 36, shared with 30 others at a full score) |
| **2nd on its intent** | SLA terms (of 26), email spoofing (of 42) |
| **In the first five** | nine of the seventeen ranked |

**[Ask any miner in your browser](https://moneyowed.vercel.app/miners)**, no key and no wallet · [What each one answers](#part-2-thirty-five-miners-for-incident-and-payment-questions) · [Full guide and all results](docs/part-2-miners.md) · [Uptime checks, every ten minutes](https://moneyowed.vercel.app/checks)

- App: **https://moneyowed.vercel.app**
- Telegram: **[@moneyowed_claims_bot](https://t.me/moneyowed_claims_bot)**
- Telegraph miner: **6198** (`moneyowed-sla`; its YAML id 2611217 was the number Telegraph used until 3 Dec 2026): registration, accuracy evidence and evaluation material in **[moneyowed-sla](https://github.com/Jennycruzy/moneyowed-sla)**
- **Part 2 miners:** **7116** supplier links, **7141** provider record, **7142** outage history, **7115** SLA terms, **7716** SEC filings, **7723** supplier check, **7761** sanctions, **7762** which flaw to fix first, **7763** CVE severity, **7764** email spoofing, **7765** company register, **7770** DNS, **7771** certificates, **7775** security review, **7776** IP reputation, **7777** link check, **7778** invoice match, **7780** payment number check, **7973** currency conversion, **7974** wallet balance, **7975** delivery window, **7976** crypto transfer check, **7977** company financials, **7978** payment fraud risk, **7979** transaction lookup, **7982** network fee, **7983** token supply, **7984** lending rate and late-payment interest, **7985** economic figures, **7986** product code, **7987** credit figures, **7988** card payment risk, **7989** travel claims, **7990** return windows, **7991** ticket refunds: [what they answer](#part-2-miners), [full guide](docs/part-2-miners.md), [code map](docs/code-map.md)
- **Mainnet, real USDC:** checks sold over x402 on **Solana mainnet and Base mainnet**, a bill paid in USDC read from **Base mainnet**, and every proof file stamped on **Solana mainnet**: [the run, with every transaction](#on-mainnet-with-real-usdc)
- Telegraph: answers are bought on Telegraph's testnet (test USDC on Solana devnet, the payment Telegraph's node offers today, with Telegraph escrow on Ethereum Sepolia as the fallback); the miner is registered on Ethereum Sepolia

## MONEY OWED repos

Each partner's work has its own repo, with its own results and a way to rerun them. The partner repos install the MONEY OWED engine from the main repo.

| Repo | What it is |
|---|---|
| **moneyowed** | This repo. The app: website, Telegram bot, command line, MCP server and agent integrations ([live](https://moneyowed.vercel.app)) |
| [moneyowed-sla](https://github.com/Jennycruzy/moneyowed-sla) | Telegraph miner 6198: SLA compliance, uptime, API health and contract answers for any buyer, with a daily public accuracy check |
| [moneyowed-mainnet](https://github.com/Jennycruzy/moneyowed-mainnet) | Every mainnet transaction (real USDC on Solana and Base), rechecked with one command |
| [moneyowed-nvidia](https://github.com/Jennycruzy/moneyowed-nvidia) | NVIDIA (#22, #23): Nemotron in the NeMo Agent Toolkit with MONEY OWED's tools, cost per completed job and results in dollars |
| [moneyowed-tencent](https://github.com/Jennycruzy/moneyowed-tencent) | Tencent (#30, #02): support requests resolved with Hunyuan, against Hunyuan alone |
| [moneyowed-statseeker](https://github.com/Jennycruzy/moneyowed-statseeker) | Statseeker, Walmart, CVS (#39-#44): carrier SLA credits across 2,000 stores from Statseeker telemetry |

## About

Paid plans at GitHub, Atlassian, Vercel, AWS and others come with a written uptime promise. When the vendor misses it, part of the bill is owed back, but only if the customer claims it in time and in the vendor's format. Most never do, so the money expires.

- **What it does.** For 17 vendors, MONEY OWED reads the vendor's own status history and SLA, works out whether the promise was missed, the credit and the last day to claim, and drafts the claim. Every result comes with a proof file anyone can re-check offline.
- **How it decides.** Plain code counts only the minutes the vendor itself marked a covered service as down, under the contract's own words, each number next to the sentence it comes from. No model sets a number. Checked against hand counts: 57 of 57 service-periods, and 120 of 120 in the comparison with NVIDIA models.
- **Telegraph, both ways.** Every check buys second opinions from other miners on Telegraph ($0.01 each, paid in USDC on Solana devnet). Our miner 6198 sells answers from the same engine: 59 paid asks in the last 15 days from 16 wallets that are not ours, among them Argus, which checks Strike's API through it before every order.
- **Real money, on mainnet.** Agents pay $0.05 in USDC over x402 on Solana or Base mainnet and get the full check back in under 3 seconds; the payment settles only after the check and its proof are saved. A bill paid in USDC is read straight from its mainnet transaction, and the credit is claimed back in USDC to the wallet that paid. Each proof's fingerprint is written to Solana mainnet. [The mainnet run](#on-mainnet-with-real-usdc): two OWED checks sold, one on each chain, every transaction linked, every proof re-checkable.
- **Where people use it.** The website, a Telegram bot, the command line, a GitHub Action, an MCP server, OpenClaw and Hermes agents, an NVIDIA NeMo agent, a pre-pay check for agent payments, and support replies with Tencent Hunyuan.
- **Status.** Live. Sales over x402, USDC bills and proof stamps have run on mainnet with real USDC ([the run](#on-mainnet-with-real-usdc)); the public site sells on testnet, so anyone can try it with free test USDC. Answers bought from Telegraph use Telegraph's testnet, which is what its node offers today; one setting moves everything to mainnet ([MAINNET.md](MAINNET.md)). It drafts claims and never sends them. MIT licence.

## For judges: verify it first (3 minutes)

No account, key or wallet needed. **One command checks all of it** from a clone and prints PASS or FAIL for each claim below (about 2 minutes):

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed && npm install
node scripts/judge.mjs
```

It ends with `19 of 19 passed`, including the mainnet sales, recomputed and matched to their Solana mainnet stamps. Or check each step by hand:

**1. See a real credit (30 s).** Open **[Jira Premium, June 2026, on a $1,000 bill](https://moneyowed.vercel.app/check/a4lYkfBx)**.
You should see: *"$250.00 was owed. The last day to claim was 15 Jul 2026."*, Jira at **98.97%** against its 99.9% promise, and all 7 incidents in June. Each one is marked counted or not, with the reason (3 counted, 445 minutes). Open **The contract terms used** to read Atlassian's own sentences behind the 99.9% and the 25% credit.

**2. See what Telegraph agents said about the same month (30 s).** Scroll to **Second opinions from Telegraph** on the same page. The check bought `SLA_COMPLIANCE_GENERAL` answers from miners on Telegraph at $0.01 each. Each row shows the miner, its answer, whether it agrees, the cost, the time and the answer hash. One miner said 100% and is marked **no**. Below that, **Contract terms from Telegraph** shows the claim clause sent as a `CONTRACT_OBLIGATION_AUDIT_GENERAL` question, and whether each answer gives the same 15-day window.

**3. Recompute it yourself, offline (90 s).** The **Download proof file** button on that page gives the same file this command fetches:

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed && npm install
curl -so proof.json https://moneyowed.vercel.app/check/a4lYkfBx/proof.json
node bin/moneyowed.js verify proof.json
```

You should see `VERIFIED: same verdict, uptime, minutes, credit and deadline as stated.` The proof carries the vendor's own incident records, each checked against the sha256 it was archived with, and the SLA text. The decision is re-run from those alone, with no network. Edit any number in the file and it fails.

**4. Ask the miner directly (30 s).** These are the endpoints Telegraph calls:

| Intent | Try it | You should see |
|---|---|---|
| `SLA_COMPLIANCE_GENERAL` | [GitHub, 2026-Q3](https://moneyowed.vercel.app/sla-compliance?service=GitHub&period=2026-Q3) | 99.3761% vs 99.9%: SLA breached |
| `SLA_COMPLIANCE_GENERAL` | [Strike Finance API, last 24 hours](https://moneyowed.vercel.app/sla-compliance?service=strike%20finance%20api&period=last%2024%20hours) | uptime from our own one-minute probes against a 99.9% reference target, with the probe count |
| `SERVER_UPTIME_MONITOR_GENERAL` | [github.com now](https://moneyowed.vercel.app/server-uptime?url=https://github.com) | a live probe plus GitHub's own 30-day uptime against its SLA |
| `API_HEALTH_CHECK_GENERAL` | [api.github.com now](https://moneyowed.vercel.app/api-health?url=https://api.github.com) | status, latency, content type, JSON validity, open GitHub incidents |
| `CONTRACT_OBLIGATION_AUDIT_GENERAL` | [a late delivery](https://moneyowed.vercel.app/contract-obligations?contract=Supplier%20shall%20deliver%20500%20units%20by%2015%20March%202026.%20Supplier%20delivered%20the%20units%20on%2020%20March%202026.) | who owes what by when, the clause quoted, **Non-compliant** |
| `CONTRACT_OBLIGATION_AUDIT_GENERAL` | [a carrier SLA credit case](https://moneyowed.vercel.app/contract-obligations?contract=SLA%2099.95%25/mo%3B%20credit%20of%20MRC%2050%25%3C99%2C25%25%3C99.5%2C10%25%3C99.9%2C5%25%3C99.95%3B%20%2B10%25%20if%20outage%3E4h%3B%20excl%20maint%20notice%3E%3D72h%2C%20customer%20equip/config/power%3B%20claim%20within%2030d.%20Sep25%3A%20circuit%20down%20380%20min%20%28carrier%20fibre%20cut%29.%20Filed%2010%20Sep.%20Claims%2035%25.) | **Credit owed: 35% of MRC**: 380 counted minutes of 43,200, 99.12% uptime, 25% tier + 10% for an outage over 4 h, claim filed on time |
| `CONTRACT_OBLIGATION_AUDIT_GENERAL` | [a minimum purchase duty](https://moneyowed.vercel.app/contract-obligations?contract=A%20distribution%20agreement%20requires%20the%20distributor%20to%20buy%20a%20minimum%20of%201%2C000%20units%20a%20quarter.%20It%20bought%20800%20in%20Q2%20and%201%2C300%20in%20Q3.%20The%20contract%20has%20no%20carry-forward%20clause.%20Is%20Q2%20a%20breach%3F) | **Yes, Q2 is a breach**: 800 units, 200 short of 1,000, and no carry-forward |
| any | [a cloud-metadata address](https://moneyowed.vercel.app/server-uptime?url=http://169.254.169.254/) | refused, never fetched |

**5. See who pays the miner (30 s).** [One of Argus's paid asks](https://devnode.telegraphprotocol.com/engine/v1/signal/0x270dcf5a66a12247d81c473c3696e75ab6f26eb13c128f27a41f370b8d6efcf4) on Telegraph's own record: Argus's wallet, our miner (`moneyowed-sla`, 6198), the Strike URL it asked about and the payment transaction. [Every paid ask to our miner](evidence/telegraph/independent-buyers.json), recounted from Telegraph's public feed on 4 Dec 2026: 123 in 600 hours, 55 of them from 13 wallets that are not ours, on 5 different days; 5 of those wallets asked 3 times or more. Each wallet's asks, days and intents are in the file's `retention` list. Recount it now with `node scripts/judge.mjs --buyers` (a few minutes; the window moves, so the numbers grow).

**6. See an answer paid in USDC on Solana (30 s).** [This Bitbucket Premium check](https://moneyowed.vercel.app/check/EridXacw) bought its Telegraph answers in test USDC on Solana devnet; each row links its transaction ([the first one](https://explorer.solana.com/tx/cw4LqRCmw5S3mXMPBruaC5jxx1cwKn2M8X2KLjfGsRw9ShxxHLL9rDxSDub12RuKrf4FrP7wsAHQW5Mid3BD7JW?cluster=devnet)).

**7. See it sold for real USDC on mainnet (30 s).** [A $0.05 USDC payment on Solana mainnet](https://explorer.solana.com/tx/WGzZ6RwStkvgsafh2XnVWgHcYxhie1Q96HDVBFMuJ1J5gfykvBPFjkQhbdfddmKqgFT2E3vp55kiTsEabGByLtC) buys the Bitbucket November check (OWED), and [the same on Base mainnet](https://basescan.org/tx/0xd6351a474aab3abf681627a1090ee8cc33c078931998f490d5fe658612ad8fab). Each proof file is in [evidence/mainnet](evidence/mainnet) and re-checks offline against its stamp on Solana mainnet:

```bash
node bin/moneyowed.js verify evidence/mainnet/ti59FzRs.proof.json --stamp 42SvAgDQ1GZqsc8GiternrZNdCo1Vvsf7EYdvktpQYFWDYQkhjwUE66raryAoPJMjX7X4DnWLmN9BrgZiSQBEuXi --cluster mainnet-beta
```

You should see `VERIFIED` and `STAMPED: this exact proof file was written to Solana at 2026-12-04T20:46:31.000Z.` All three runs are in [the mainnet table](#on-mainnet-with-real-usdc).

**Optional, 2 more minutes:**
- [Run your own check](https://moneyowed.vercel.app/check): pick a vendor, a period and your bill.
- See the [GitHub Action](#in-your-own-repo-every-month) open a real claim issue: [issue #1](https://github.com/Jennycruzy/moneyowed/issues/1), from [this run](https://github.com/Jennycruzy/moneyowed/actions/workflows/sla-credits.yml).
- Read every Telegraph purchase the app has made: [/purchases.json](https://moneyowed.vercel.app/purchases.json).

---

<a id="part-2-miners"></a>

## Part 2: thirty-five miners for incident and payment questions

**New in Part 2 (from 17 Dec 2026): thirty-five miners, all active on Telegraph. Twenty-three have passed Telegraph's entry test.** Seventeen of the thirty-five, for the payment itself, were registered on 1 January 2027: currency conversion, transaction lookup, transfer check, wallet balance, delivery window, company financials, payment risk, network fees, token supply, lending rates with late-payment interest, economic figures, product codes, credit figures, card payment risk, travel claims, return windows and ticket refunds. Places in Telegraph's scoring are [at the top of this page](#money-owed), and miner by miner in the [guide](docs/part-2-miners.md#the-thirty-five-part-2-miners).

When a company is hit by an outage or a cyber incident, these answer who is tied to it, what its provider had published at that moment, how long that provider's incidents usually run, whether an SLA was missed, whether the company has told its regulator, whether a supplier is who it says it is, whether a party is under sanctions, which vulnerability to fix first, how severe a flaw is, whether a supplier's email address can be faked, what the official register says about a company, what a domain's DNS says now, whether a site's certificate is valid, whether the software in use has known flaws, whether an address in the logs is a known attacker, whether a link is a phishing trap, whether the supplier's invoice ties out, and whether a payment number is real. Each is registered on its own and uses plain code over public records or the figures in the question, with no language model. When the record cannot answer, it says so.

**Try one (30 s, no wallet):** [Who is exposed to the Woolworths cyber attack?](https://moneyowed.vercel.app/miner/links?question=Who%20is%20exposed%20to%20the%20Woolworths%20cyber%20attack%3F) You should see its named suppliers, each with a quote and page, and Inghams' own figure for its loss: AUD 10 million to AUD 20 million. Or name two companies: [Was Kmart affected by the Yotpo breach?](https://moneyowed.vercel.app/miner/links?question=Was%20Kmart%20affected%20by%20the%20Yotpo%20breach%3F)

**[Ask any of them in your browser](https://moneyowed.vercel.app/miners)**: pick a miner, start from an example or type your own question, and read the answer with its JSON and the matching curl line. No key and no wallet.

**[Full guide](docs/part-2-miners.md)**: one incident through the miners, inputs, sources, limits and how to run them.

| Miner | What it answers | Try it |
|---|---|---|
| 7116 `moneyowed-supplier-links` (passed its entry test 5 of 5, live) | Who an Australian organisation buys from and sells to, from the public federal contract register (AusTender), each link with its notice number, value and source; a contract notice number is checked against the record, and orders split to stay under an approval limit are caught. For private companies (Woolworths, Coles, Bunnings, Kmart, Officeworks, NAB, Commonwealth Bank, Westpac, ANZ, ALDI, and the retailers hit through Yotpo and Bazaarvoice), links the companies, their suppliers or the press have published, each with its quote, page and date | [Who does the Department of Home Affairs buy from?](https://moneyowed.vercel.app/miner/links?question=Who%20does%20the%20Department%20of%20Home%20Affairs%20buy%20from%3F) · [Who is exposed to the Woolworths cyber attack?](https://moneyowed.vercel.app/miner/links?question=Who%20is%20exposed%20to%20the%20Woolworths%20cyber%20attack%3F) |
| 7141 `moneyowed-provider-record` (passed its entry test 5 of 5, live) | Was a provider itself reporting an incident at a stated time, in a stated region: Google Cloud by region, and 25 status pages (GitHub, Atlassian, Twilio, Xero, Yotpo, Akamai, Snowflake, MongoDB and others). Times are read in the zone given ("9am Sydney time"). With `as_of` it replays only what the provider had written by that moment | [Google Cloud, London, 20 Oct 2026, 9am](https://moneyowed.vercel.app/miner/provider?question=Was%20Google%20Cloud%20reporting%20an%20incident%20in%20London%20on%2020%20October%202026%20at%209am%20London%20time%3F) · [Yotpo, replayed 25 minutes before it posted](https://moneyowed.vercel.app/miner/provider?question=Was%20Yotpo%20reporting%20an%20incident%3F&as_of=2026-12-20%2001%3A30%20UTC) |
| 7142 `moneyowed-outage-history` (passed its entry test 4 of 4, live) | How long a provider's past incidents lasted: how many, the median, the 90th percentile (only with 10 or more), the longest with its link, and how many ran past 1 hour, 4 hours, 24 hours, 7 days and 30 days. A region's figures use only incidents that name that region | [Google Cloud, us-central1](https://moneyowed.vercel.app/miner/outages?question=How%20long%20did%20past%20Google%20Cloud%20incidents%20in%20us-central1%20last%3F) · [Xero](https://moneyowed.vercel.app/miner/outages?question=How%20long%20do%20Xero%20incidents%20usually%20last%3F) |
| 7115 `moneyowed-sla-terms` (live) | Whether a service met its SLA from the terms and figures stated in the question, for any service: uptime targets, downtime, excluded maintenance, response and resolution limits, p95 and p99 targets, late and unanswered tickets, each figure worked out with exact calendar lengths. An automatic receipt is not counted as a reply | [99.9% with 50 minutes down in a 30-day month](https://moneyowed.vercel.app/miner/sla-terms?question=SLA%3A%2099.9%25%20uptime%20over%20a%2030-day%20month.%20It%20was%20down%2050%20minutes.%20Met%3F) |
| 7716 `moneyowed-filing-record` (passed its entry test 4 of 5, live) | Whether a company has made a stated SEC filing, when EDGAR accepted it (Eastern time and UTC) and the figures it reported beside a year earlier; whether it is up to date with its reports. Cyber-incident disclosures (8-K item 1.05) for one company or across all filers | [Who disclosed a cyber incident in the last 60 days?](https://moneyowed.vercel.app/miner/filings?question=Which%20companies%20disclosed%20a%20material%20cybersecurity%20incident%20in%20the%20last%2060%20days%3F) · [Tesla's latest 10-Q](https://moneyowed.vercel.app/miner/filings?question=Has%20Tesla%20filed%20its%20latest%2010-Q%2C%20when%20was%20it%20accepted%2C%20and%20what%20did%20it%20disclose%20about%20margins%3F) |
| 7723 `moneyowed-vendor-check` (live) | Whether a supplier is who it says it is before it is paid: tax number (EU, Australia, US), legal registration, bank account number and holder, US and UN sanctions, each against its official source and each passed, failed or not checked. A payee that is not the company on the contract is stopped | [A real supplier](https://moneyowed.vercel.app/miner/vendor?question=Verify%20supplier%20Google%20Ireland%20Limited%2C%20VAT%20IE6388047V%2C%20before%20we%20pay%20them.) · [The same number under another name](https://moneyowed.vercel.app/miner/vendor?question=Check%20vendor%20Contoso%20Ireland%20Ltd%20with%20VAT%20number%20IE6388047V.) |
| 7761 `moneyowed-sanctions-check` (passed its entry test 3 of 5, live) | Whether a person, company, ship or crypto wallet is on the US OFAC, EU, UN or UK sanctions lists, read daily from each publisher. Spelling, word order and Cyrillic are allowed for; a different birth date is reported as a likely false positive; a party on one list is followed to the others | [Is Sovcomflot on any list?](https://moneyowed.vercel.app/miner/sanctions?question=Screen%20Sovcomflot) · [The same name, another birth date](https://moneyowed.vercel.app/miner/sanctions?question=Screen%20Sergei%20Lavrov%2C%20DOB%205%20May%201991%2C%20Latvia) |
| 7762 `moneyowed-fix-first` (passed its entry test 5 of 5, live) | Which vulnerability to fix first: CVSS from NVD, known exploitation from CISA KEV, the chance of exploitation from EPSS, weighed with what the question says about each system. Findings described in plain sentences, or by a CVSS vector, are ranked on their own facts | [Internal build server or public file transfer?](https://moneyowed.vercel.app/miner/triage?question=CVE-2024-3094%20on%20an%20internal%20build%20server%20and%20CVE-2023-34362%20on%20an%20internet-facing%20file%20transfer%20host%3A%20what%20do%20we%20patch%20first%3F) · [Two of four](https://moneyowed.vercel.app/miner/triage?question=We%20can%20only%20patch%20two%20this%20week%3A%20Log4Shell%2C%20Heartbleed%2C%20Spring4Shell%2C%20PrintNightmare.%20Which%20two%3F) |
| 7763 `moneyowed-cve-record` (passed its entry test 4 of 4, live) | How severe one CVE is, with the NVD score and who gave it, the affected and fixed versions, whether the version you run is among them, and whether it is known to be exploited | [Log4Shell and version 2.14.1](https://moneyowed.vercel.app/miner/cve?question=We%20run%20Log4j%202.14.1.%20Are%20we%20exposed%20to%20Log4Shell%3F) · [A vendor score that is not the NVD score](https://moneyowed.vercel.app/miner/cve?question=Vendor%20says%20CVE-2023-4966%20is%209.4%2C%20is%20that%20the%20NVD%20score%3F) |
| 7764 `moneyowed-email-spoof-check` (passed its entry test 3 of 5, live) | Whether mail that fakes a domain is stopped (DMARC, SPF, DKIM, read from public DNS), and what message headers show: a pass that belongs to another domain, replies that go elsewhere, a sender posing as a government body, an attachment that is a program | [Can paypal.com be faked?](https://moneyowed.vercel.app/miner/email-security?question=Can%20someone%20spoof%20email%20from%20paypal.com%3F) · [A changed-bank-details email](https://moneyowed.vercel.app/miner/email-security?question=Genuine%3F%20From%3A%20billing%40stripe.com%20Reply-To%3A%20billing%40stripe-payments.co%20Return-Path%3A%20bounce%40mailer.ru%20Authentication-Results%3A%20spf%3Dpass%20smtp.mailfrom%3Dbounce%40mailer.ru%3B%20dkim%3Dnone%3B%20dmarc%3Dfail) |
| 7765 `moneyowed-company-register` (passed its entry test 3 of 5, live) | A company's official record from its own country's register: legal name, number, status, address, date, former names, and directors or owners where the register opens them. Fourteen national registers, five US states, and the LEI register for the rest | [Equinor in Norway, with directors](https://moneyowed.vercel.app/miner/registry?question=Look%20up%20Equinor%20ASA%20in%20Norway%3A%20status%2C%20number%20and%20directors) · [A number that belongs to someone else](https://moneyowed.vercel.app/miner/registry?question=Does%20company%20number%2009740322%20belong%20to%20Acme%20Widgets%20Ltd%3F) |
| 7770 `moneyowed-dns-record` (passed its entry test 3 of 5, live) | What a domain's DNS says now, read live from two public resolvers: every value with its TTL, whether the two agree, and whether DNSSEC holds. A name that does not exist, a missing record and a failing name server are told apart, and an expected value is held against the answer | [Gmail's mail servers](https://moneyowed.vercel.app/miner/dns?question=What%20are%20the%20MX%20records%20of%20gmail.com%3F) · [A domain with broken DNSSEC](https://moneyowed.vercel.app/miner/dns?question=Check%20dnssec-failed.org%20A%20record) |
| 7771 `moneyowed-certificate-check` (passed its entry test 4 of 4, live) | Whether a site's TLS certificate is valid and trusted now: dates, name, chain, and the issuer's own revocation list. Names what is wrong, and warns when it runs out within three weeks | [A revoked certificate](https://moneyowed.vercel.app/miner/certificate?question=Is%20revoked.badssl.com%20certificate%20valid%3F) · [An expired one](https://moneyowed.vercel.app/miner/certificate?question=Is%20expired.badssl.com%20certificate%20valid%3F) |
| 7775 `moneyowed-security-review` (passed its entry test 4 of 5, live) | Whether the software a supplier runs is safe: known flaws in its packages with the version that fixes them (from OSV, for eight package systems or a public GitHub repository), keys left in the text, injection and unsafe settings, in code or described in words, and a site's protective headers | [Two old packages](https://moneyowed.vercel.app/miner/security-review?question=Scan%20these%20dependencies%20for%20known%20CVEs%3A%20lodash%204.17.15%2C%20express%204.16.0) · [A package that carried harmful code](https://moneyowed.vercel.app/miner/security-review?question=Is%20event-stream%203.3.6%20compromised%3F) |
| 7776 `moneyowed-ip-reputation` (live) | Whether an address in the logs is known for attacks: botnet servers, brute-force reports, hijacked machines and Tor exits, each from the list's own publisher, with a risk score, the network's owner and where to report it. An address on no list is never called safe | [A Tor exit](https://moneyowed.vercel.app/miner/ip-reputation?question=Is%20185.220.101.1%20malicious%3F) · [Evidence in the question](https://moneyowed.vercel.app/miner/ip-reputation?question=203.0.113.45%20made%201%2C200%20failed%20SSH%20logins%20in%2010%20minutes.%20Risk%3F) |
| 7777 `moneyowed-link-check` (passed its entry test 5 of 5, live) | Whether a link is listed for phishing or malware, and by whom: four open lists and two DNS services that refuse known bad names, with the age of the name, where a short link leads, and signs such as a borrowed brand. The link is never opened, and one on no list is never called safe | [A dressed-up PayPal address](https://moneyowed.vercel.app/miner/link-check?question=Is%20https%3A%2F%2Fpaypal.com.secure-login-verify.top%2Faccount%20safe%3F) |
| 7778 `moneyowed-invoice-match` (passed its entry test 3 of 5, live) | Whether an invoice ties out with its order, goods receipt, ledger entry or payment. Every line, tax and total is worked out again, and each point that does not agree is named with its amount and what the documents support | [100 billed, 95 received](https://moneyowed.vercel.app/miner/invoice-match?question=Invoice%3A%20100%20units%20at%20%2412.50.%20PO%3A%20100%20units%20at%20%2412.00.%20Receipt%3A%2095%20units.%20Do%20they%20match%3F) |
| 7780 `moneyowed-payment-number` (passed its entry test 4 of 5, live) | Whether a card prefix, US routing number, IBAN or SWIFT code is valid, and for cards, IBANs and SWIFT codes which bank it belongs to: check digits and ranges by each number's own rules, the bank from open lists, held against the bank named in the question. Full card and account numbers are never repeated or sent on | [A card prefix and a routing number](https://moneyowed.vercel.app/miner/payment-number?question=Is%20BIN%20411111%20a%20valid%20Visa%2C%20and%20is%20021000021%20an%20active%20ACH%20routing%20number%3F) · [A mistyped routing number](https://moneyowed.vercel.app/miner/payment-number?question=Is%20021000022%20a%20valid%20ABA%20routing%20number%3F) |
| 7973 `moneyowed-currency-conversion` (passed its entry test, live) | What an amount is in another currency at the European Central Bank's reference rate, for the latest day or any working day since 1999; a rate or bank margin stated in the question is worked out and held against the published one. | [100 dollars in euros](https://moneyowed.vercel.app/miner/currency?question=How%20much%20is%20100%20US%20dollars%20in%20EUR%20right%20now%3F) · [Was that a fair rate?](https://moneyowed.vercel.app/miner/currency?question=Is%201%20USD%20%3D%200.80%20EUR%20a%20good%20rate%20for%2010%2C000%20USD%3F) |
| 7974 `moneyowed-wallet-balance` (passed its entry test, live) | What a wallet holds now and whether it covers an amount: the chain's own coin and USDC, USDT, DAI or WETH, by address or ENS name, on nine networks. Says when a wallet has tokens but no coin for the fee. | [Can it pay?](https://moneyowed.vercel.app/miner/wallet-balance?question=Can%200x9a730b12b52ac2938dff52d5529943e1c26b1532%20on%20Base%20cover%20a%20payment%20of%205%2C000%20USDC%3F) · [By ENS name](https://moneyowed.vercel.app/miner/wallet-balance?question=What%20is%20the%20ETH%20balance%20of%20vitalik.eth%3F) |
| 7975 `moneyowed-delivery-window` (passed its entry test, live) | When a delivery is due and whether it was late: business days, promised dates, time slots, cut-off times and late charges from the question, and the published range of UPS, FedEx, USPS, Royal Mail and DHL services. | [2 to 3 business days](https://moneyowed.vercel.app/miner/delivery?question=Order%20placed%20Tuesday%2015%20December%202026%2C%20delivery%20promised%20in%202%20to%203%20business%20days.%20What%20is%20the%20latest%20date%20it%20should%20arrive%3F) · [Late, with a capped charge](https://moneyowed.vercel.app/miner/delivery?question=Promised%20by%2010%20November%202026%2C%20delivered%2017%20November%202026.%20Contract%3A%201%25%20of%20the%20order%20value%20per%20day%20late%2C%20capped%20at%205%25.%20Order%20value%20EUR%2020%2C000.%20What%20penalty%3F) |
| 7976 `moneyowed-transfer-check` (passed its entry test, live) | Whether a claimed crypto payment is real and right: amount, token, receiver, sender and network are each held against the transaction's receipt, and a token that only borrows a known name is called out. | [Was it really paid?](https://moneyowed.vercel.app/miner/transfer-check?question=The%20supplier%20says%2092.86%20USDC%20was%20paid%20to%200x0510b1a8b756836e0563358737d445aa8589cfe7%20in%200xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a%20on%20Ethereum.%20Is%20that%20true%3F) · [Five dollars short](https://moneyowed.vercel.app/miner/transfer-check?question=Invoice%20was%202%2C500%20USDC%20but%20only%202%2C495%20USDC%20arrived.%20Paid%20in%20full%3F) |
| 7977 `moneyowed-company-financials` (passed its entry test, live) | A company's filed figures from the SEC beside a year earlier, with margins, ratios and the warning signs a buyer looks for; figures written in the question are worked out as they stand; market cap, volume and supply for a crypto asset. | [Is the supplier sound?](https://moneyowed.vercel.app/miner/financials?question=Is%20Tesla%20financially%20healthy%3F) · [Filed revenue](https://moneyowed.vercel.app/miner/financials?question=What%20was%20Microsoft%27s%20revenue%20in%20fiscal%202025%3F) |
| 7978 `moneyowed-payment-risk` (live) | How likely a payment request or card order is a fraud, by fixed rules over the signs told in the question and the checks already made, with a score, a level and the next step. An amount or a name alone is never judged. | [New bank details, pay today](https://moneyowed.vercel.app/miner/payment-risk?question=Our%20supplier%20emailed%20new%20bank%20details%20and%20asks%20us%20to%20pay%20%2448%2C000%20today.%20Is%20it%20fraud%3F) · [Called back and confirmed](https://moneyowed.vercel.app/miner/payment-risk?question=Supplier%20changed%20bank%20account.%20We%20called%20them%20on%20the%20number%20on%20file%20and%20they%20confirmed.%20Name%20matches.) |
| 7979 `moneyowed-transaction-lookup` (passed its entry test, live) | What one blockchain transaction did: confirmed, reverted, pending or not found, with its block, time, sender, receiver, amounts and fee. Seven EVM chains, Solana and Bitcoin; the network is found when it is not named. | [What did it do?](https://moneyowed.vercel.app/miner/transaction?question=What%20happened%20in%20transaction%200xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a%3F) · [A famous one on Bitcoin](https://moneyowed.vercel.app/miner/transaction?question=Bitcoin%20transaction%20a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d) |
| 7982 `moneyowed-network-fee` (passed its entry test, live) | What a transaction costs on a network now: the gas price in gwei and the cost of a transfer, a token transfer and a swap in coin and dollars, on seven EVM chains, Bitcoin and Solana, one by one or side by side. | [Cheapest network now](https://moneyowed.vercel.app/miner/network-fee?question=Which%20network%20is%20cheapest%20to%20send%20a%20payment%20on%20right%20now%3F) · [Gas on Ethereum](https://moneyowed.vercel.app/miner/network-fee?question=What%20is%20the%20current%20gas%20price%20in%20gwei%20on%20Ethereum%3F) |
| 7983 `moneyowed-token-supply` (live) | How many of a token exist, read from its own contract on each network with the block and the part held at burn addresses. Bridged copies are left out of the sum, and a stated supply is held against the contract. | [USDC on every network](https://moneyowed.vercel.app/miner/token-supply?question=How%20much%20USDC%20exists%20across%20all%20chains%3F) · [Is the claim right?](https://moneyowed.vercel.app/miner/token-supply?question=A%20project%20claims%20PEPE%20supply%20is%20420.69%20trillion.%20Verify.) |
| 7984 `moneyowed-lending-rate` (live) | What a late invoice owes in interest by UK or EU law, what a loan or an early-payment discount costs, and the published rates behind them: SOFR, federal funds, US prime, Treasury yields, the ECB and the Bank of England. | [Interest on a late invoice](https://moneyowed.vercel.app/miner/lending-rate?question=A%20UK%20customer%20is%2045%20days%20late%20on%20a%20%C2%A312%2C000%20invoice.%20How%20much%20statutory%20interest%20can%20I%20charge%3F) · [Is the discount worth it?](https://moneyowed.vercel.app/miner/lending-rate?question=Supplier%20offers%202%2F10%20net%2030.%20What%20annual%20rate%20is%20that%3F) |
| 7985 `moneyowed-economic-figures` (passed its entry test, live) | A country's published inflation, unemployment, GDP, debt, trade and policy rate, each with its month or year and publisher. Price clauses, real rates and index changes are worked out. | [Latest US inflation](https://moneyowed.vercel.app/miner/economy?question=What%20was%20the%20latest%20US%20CPI%20year-over-year%20print%3F) · [Is a 9% rise fair?](https://moneyowed.vercel.app/miner/economy?question=My%20US%20supplier%20wants%209%25%20more%20because%20of%20inflation.%20Is%20that%20justified%3F) |
| 7986 `moneyowed-product-code` (live) | Whether the number on a product is real: the check digit of a barcode (GTIN, UPC, EAN), ISBN, IMEI or VIN, the GS1 office behind the prefix, and the product or vehicle listed under it. A right number is never called proof of a genuine item. | [Is this barcode valid?](https://moneyowed.vercel.app/miner/product-code?question=GTIN%204006381333932%20valid%3F) · [Does the VIN fit the car?](https://moneyowed.vercel.app/miner/product-code?question=VIN%201HGCM82633A004352%2C%20seller%20says%20it%20is%20a%202003%20Honda%20Accord) |
| 7987 `moneyowed-credit-figures` (live) | A credit score held against its published scale and band (FICO, VantageScore, UK bureaus, D&B PAYDEX), and debt-to-income or credit use worked out from the amounts. Nobody's credit file is read. | [Is 720 good?](https://moneyowed.vercel.app/miner/credit-figures?question=Is%20a%20FICO%20score%20of%20720%20good%3F) · [A customer's PAYDEX](https://moneyowed.vercel.app/miner/credit-figures?question=PAYDEX%20of%2078%20for%20a%20customer%2C%20should%20I%20give%20net%2030%3F) |
| 7988 `moneyowed-card-risk` (live) | How risky one payment is to accept: fast repeated attempts, failed address or code checks, countries that do not agree, easy-to-resell goods and a new buyer count against it; 3-D Secure and a clean record count for it. A shop's chargeback rate is worked out too. | [Six tries in ten minutes](https://moneyowed.vercel.app/miner/card-risk?question=Score%20the%20chargeback%20risk%20of%20a%20%242%2C400%20electronics%20purchase%20on%20a%20card%20that%20made%206%20attempts%20in%2010%20minutes.) · [Is our rate too high?](https://moneyowed.vercel.app/miner/card-risk?question=We%20had%20180%20chargebacks%20on%209%2C000%20transactions%20this%20month.%20Is%20our%20rate%20too%20high%3F) |
| 7989 `moneyowed-travel-claim` (live) | Whether a US airport or a New York, London, Boston or Chicago line is disrupted now, from the operators' own feeds, and what an airline owes for a late, cancelled or overbooked flight, worked out from the route, the delay and the notice under EU, UK and US rules. | [Late from Paris](https://moneyowed.vercel.app/miner/travel-claim?question=My%20flight%20from%20Paris%20to%20New%20York%20arrived%205%20hours%20late%20because%20of%20a%20technical%20fault.%20What%20am%20I%20owed%3F) · [Any delays at JFK?](https://moneyowed.vercel.app/miner/travel-claim?question=Is%20there%20a%20ground%20stop%20or%20delay%20at%20JFK%20right%20now%3F) |
| 7990 `moneyowed-return-window` (live) | Whether a purchase can still go back, the last day, and what comes back after fees, from the policy and dates in the question. The windows of Amazon, Apple, IKEA US and Zappos were read on their own pages; seven others are given as reported and marked as not confirmed. | [With a restocking fee](https://moneyowed.vercel.app/miner/return-window?question=Returns%20are%20accepted%20within%2030%20days%20of%20delivery%20with%20a%2015%25%20restocking%20fee%20on%20opened%20items.%20It%20was%20delivered%20on%2010%20December%202026%2C%20I%20opened%20it%20and%20paid%20%24200.%20What%20do%20I%20get%20back%3F) · [An opened IKEA lamp](https://moneyowed.vercel.app/miner/return-window?question=I%20bought%20a%20lamp%20at%20IKEA%20200%20days%20ago%20and%20opened%20it.%20Can%20I%20return%20it%3F) |
| 7991 `moneyowed-ticket-refund` (live) | What a ticket's own terms give back and what a change costs: penalties, booking fees, fare differences and free-change deadlines, with the US 24-hour rule and the refund due when the airline cancels. Rules that are not in the question are not guessed. | [What comes back?](https://moneyowed.vercel.app/miner/ticket-refund?question=Fare%20EUR%2080%2C%20refundable%20with%20a%20cancellation%20penalty%20of%20EUR%2012.%20Date%20change%20fee%20EUR%205.%20Separate%20booking%20fee%20EUR%209%20is%20non-refundable.%20How%20much%20cash%20comes%20back%20if%20I%20cancel%3F) · [A late change](https://moneyowed.vercel.app/miner/ticket-refund?question=Flex%20fare%3A%20change%20free%20until%2024%20hours%20before%20departure%2C%20then%2070%20dollars%20plus%20the%20fare%20difference.%20I%20change%2010%20hours%20before%20and%20the%20new%20fare%20is%2045%20dollars%20higher.%20What%20do%20I%20pay%3F) |

When a question brings its own readings (probe counts per region, a captured reply with its limits, downtime against a commitment, an order export with its lines), they are judged by arithmetic in code and the answer says so: nothing is probed or looked up in their place ([src/statedcheck.js](src/statedcheck.js), [src/ordersheet.js](src/ordersheet.js), [src/orderextract.js](src/orderextract.js), tests in [test/statedcheck.test.js](test/statedcheck.test.js) and [test/quoted-extracts.test.js](test/quoted-extracts.test.js)). [What each miner reads from a quoted record](docs/part-2-miners.md#questions-that-bring-their-own-record). A live check never stands in for an earlier time; the answer says when it was made.

**General questions and earlier days.** A question that brings no record ("What is the OFAC 50 percent rule?", "How much downtime does 99.95% allow in a year?") gets a fixed answer in that miner's subject, written from the published rules and marked as general; it is given only when there was nothing to check ([src/general.js](src/general.js), tests in [test/general.test.js](test/general.test.js)). A question that states its own figures is worked out from them, with the sum shown ([src/worked.js](src/worked.js)). A question about an earlier day says first what the record can show for that day, then gives today's record under its own date: [general questions](docs/part-2-miners.md#general-questions-in-a-miners-subject), [earlier days](docs/part-2-miners.md#questions-about-an-earlier-day).

**Used through the Telegraph MCP.** Claude Code asked who is exposed to the December 2026 Yotpo incident, what Yotpo had published and how long its incidents last. 7116, 7141 and 7142 answered, each paid with a receipt: [every request and answer](evidence/telegraph/mcp-yotpo-incident.json), [how to repeat it](docs/part-2-miners.md#through-the-telegraph-mcp). On 31 December it asked a second job, an accounts team about to pay a supplier: 7777, 7116 and 7761 answered, each paid with a receipt: [every request and answer](evidence/telegraph/mcp-supplier-payment-31dec.json).

**Links between private companies** are in [links/companies.json](links/companies.json): 149 links, each a sentence someone published, with the page and its date (or marked undated). Where a supplier stated what an incident at its customer cost it, the answer repeats that figure as the supplier's own. A company that says it has stopped using a provider is marked, and a deal known to have ended is left out. The list is not complete and says so. `node scripts/links-check.js` re-reads every page and fails if a quote is no longer on it; a page that refuses the request is counted as unread, never as confirmed.

What the provider record will not do, by design ([src/provider.js](src/provider.js), [src/statusstore.js](src/statusstore.js), tests in [test/provider.test.js](test/provider.test.js)):
- **It reports the provider's own claim, never "verified up".** No published incident is never turned into "the service was up"; `is_up` is false only where the provider itself marked an outage.
- **A replay uses only what was written by the cut-off.** Providers back-date posts, so the record keeps both the time a post states and the time it was really written. An incident resolved later still shows as open; a report filed afterwards under an earlier date is not shown before it existed.
- **A region is never borrowed.** An incident that names no region, or a global one, is reported apart and never counted as an incident in the region asked. A region with no incident on record gets no figure from other regions.
- **An end time is only ever the provider's own.** An event the provider has not closed stays open. An incident the provider's page stopped listing without an end is marked from the first read that no longer lists it.
- **The record's start date is proven.** It is the oldest month for which every incident on the provider's history page is held in the archive; a question before it is answered "not known".
- **Same time is not cause.** Every answer says a provider incident at the same time is not, by itself, evidence that it caused another organisation's incident.

## Where it plugs in

One engine, reached from wherever the people who pay vendors already work. Each line links to the section with the command and what you should see.

| Integration | What it does there | Try it | Proof |
|---|---|---|---|
| **Telegraph, as a buyer** | every check buys SLA and contract answers from ranked miners, $0.01 each, and shows them beside its own count | open any [check page](https://moneyowed.vercel.app/check/a4lYkfBx) | [every purchase](https://moneyowed.vercel.app/purchases.json) |
| **Telegraph, as a seller** | miner 6198 answers SLA compliance, server uptime, API health and contract obligation questions for any buyer; 59 paid asks in the 15 days to 7 Dec 2026 came from 16 wallets that are not ours, 12 of them from Argus | [the four endpoints](#for-judges-verify-it-first-3-minutes) | [moneyowed-sla](https://github.com/Jennycruzy/moneyowed-sla) |
| **x402 on mainnet (Solana and Base, real USDC)** | an agent pays $0.05 in USDC and gets the full check, its proof file and the proof's Solana mainnet stamp; a renewal pack is $0.25. Settled through the PayAI facilitator; the payment settles only after the check is saved | `MONEYOWED_NETWORK=mainnet`, then `GET /x402/check?vendor=bitbucket&period=2026-11&spend=2000` | [the mainnet run](#on-mainnet-with-real-usdc): [Solana payment](https://explorer.solana.com/tx/WGzZ6RwStkvgsafh2XnVWgHcYxhie1Q96HDVBFMuJ1J5gfykvBPFjkQhbdfddmKqgFT2E3vp55kiTsEabGByLtC), [Base payment](https://basescan.org/tx/0xd6351a474aab3abf681627a1090ee8cc33c078931998f490d5fe658612ad8fab), [proofs](evidence/mainnet) |
| **Agent payments (Visa CLI and any script)** | before an agent pays for a plan: PAY, DO NOT PAY or HOLD, with exit codes 0 / 3 / 4 to gate the payment | `moneyowed prepay jira --plan standard --amount 900` | [Before you pay a vendor](#before-you-pay-a-vendor) |
| **Argus (execution for AI trading agents on Strike), both ways** | Argus asks our miner whether Strike's order-book API is healthy before every order, and stops the order if it is down. At Argus's request our `SLA_COMPLIANCE_GENERAL` miner also answers for Strike's API (for example "strike finance api" over "last 24 hours"), from our own one-minute probes, every one of them public. We ask Argus's miner (6262, CRYPTO_PRICE_USD) for the coin price when a vendor bill was paid in BTC, ETH, SOL, XRP or BNB: the credit stays in that coin, and its dollar value at check time is a paid Telegraph answer | `moneyowed check sanity 2026-10 --plan e1 --spend 0.8 --paid-in ETH` | [Argus proof page](https://tradeargusio.xyz/#/telegraph); [their code](https://github.com/softalpha0/argus/blob/telegraph-s2/server/src/telegraph/venueHealth.ts); [ours](src/argus.js); [every Strike probe](https://moneyowed.vercel.app/miner/probes/strike) |
| **Renewal pack** | before a team renews a vendor: the last 12 months (or 4 quarters) against its own SLA, the credits still claimable, the ones past their window, and each clause to raise, quoted next to what the year's records show | [moneyowed.vercel.app/renewal](https://moneyowed.vercel.app/renewal) or `GET /api/renewal/<vendor>?spend=2000` | [Renewal pack](#renewal-pack); [code](src/renewal.js) |
| **Blockchain RPC (bring your own SLA)** | Alchemy, QuickNode and Infura keep their credit terms in each customer's order form. Paste it, pick the chains you pay for, and each chain's mainnet RPC downtime is counted from the provider's own status history against your terms, with the same verdict, claim deadline and proof file | [moneyowed.vercel.app/contract](https://moneyowed.vercel.app/contract) or `POST /api/contract-check` | [Bring your own SLA](#bring-your-own-sla-alchemy-quicknode-infura); [code](src/byosla.js) |
| **x402 (agents buy a check)** | any agent with an x402 client buys a full check for $0.05, or a vendor's renewal pack for $0.25, in USDC on Base or Solana, with no account or key: it gets the result, the proof files and their Solana stamps, and every sale is listed with its payment on chain | `curl -i "https://moneyowed.vercel.app/x402/check?vendor=github&period=2026-Q3&spend=6000"` | [Agents buy a check](#agents-buy-a-check-x402); [every sale](https://moneyowed.vercel.app/sales.json); [code](src/sell.js) |
| **Solana and Base (USDC payments)** | Each Telegraph answer a check buys is paid in test USDC through Telegraph's own payment offer, on Solana devnet or Base Sepolia in the order `TELEGRAPH_PAY` gives (`solana,base`); the check page links every payment's transaction, and escrow is the last fallback | `TELEGRAPH_PAY=solana SOLANA_PRIVATE_KEY=... npm start` | [a live check paid on Solana](https://moneyowed.vercel.app/check/EridXacw); [first transaction](https://explorer.solana.com/tx/cw4LqRCmw5S3mXMPBruaC5jxx1cwKn2M8X2KLjfGsRw9ShxxHLL9rDxSDub12RuKrf4FrP7wsAHQW5Mid3BD7JW?cluster=devnet); [code](src/solanapay.js); [an answer paid on Base](https://sepolia.basescan.org/tx/0x57a2db25cea7cbfa851ec44251332167707ed7c2b5eb2d4a8569b259b7ebaac2) ([code](src/basepay.js)) |
| **Bills paid in USDC, read from the chain** | a customer who paid the vendor in USDC pastes the payment's transaction (Base, Solana or Ethereum); MONEY OWED reads the amount, the paying wallet and the time from the chain itself, works out the credit in USDC (counted at $1), and the claim draft asks for it back in USDC to the wallet that paid, citing the transaction | `curl -X POST https://moneyowed.vercel.app/api/check -H "content-type: application/json" -d '{"vendor":"bitbucket","period":"2026-11","paid_in":"USDC","paid_chain":"base","paid_tx":"0x57a2db25cea7cbfa851ec44251332167707ed7c2b5eb2d4a8569b259b7ebaac2"}'` | [code](src/usdcbill.js); the "Paid in USDC" field on [the check form](https://moneyowed.vercel.app/check) |
| **AskLens (link and wallet safety on Telegraph), both ways** | AskLens Buyer, an OpenClaw agent, runs a weekly "credits owed" task: it buys `SLA_COMPLIANCE_GENERAL` from our miner 6198 for each vendor the user pays, and when the vendor missed its promise it alerts with the credit and the last day to claim (its first live run caught Bitbucket's November miss: 99.36% against 99.9%, 10% credit, claim by 15 Dec; [setup](https://github.com/Sireadell/asklens/blob/main/openclaw-skill/SKILL.md#credits-owed-uptime-promises), [code](https://github.com/Sireadell/asklens/commit/3f8f2c1), [the paid ask on Telegraph](https://devnode.telegraphprotocol.com/engine/v1/signal/0x08ccaa0d06f84dd11ddfeff5a62f8e9ecfb9d760c6e164dfb57cdafcfda5a19d)). The other way, the page or address each claim is sent to is checked by AskLens's scanners on Telegraph and labelled on the claim (safe, warning, or not confirmed); a bill's pay-to wallet is checked by AskLens before the pre-pay check says PAY | `moneyowed prepay buildkite --plan tier-2-3 --pay-to 0x...` | [a claim with its link check](https://moneyowed.vercel.app/claim/ngKkuzuI); [`/api/claim-link/bitbucket`](https://moneyowed.vercel.app/api/claim-link/bitbucket) |
| **Steady (Solana transaction checks)** | every Solana payment the app makes to a Telegraph miner, and every proof stamp, is signed, then held back while [Steady](https://steady.jdollar.site)'s `/presign` tries it on Solana without sending it and screens who receives money. On "block" nothing is sent and the question is not paid another way; on "ok" or "caution" it is paid, and Steady's verdict and signed memo stay with that purchase | open any [check page](https://moneyowed.vercel.app/check/1hWyMFVW): each Solana payment says "Steady check" under its transaction | [a payment Steady checked](https://explorer.solana.com/tx/2j5rJ3G7RpjyQseGGNcq2mJVR6eFUF68b7Qi37tMLj1z1nXdpoeSbg5oqMYoN8rJKaPw9M1VKMvAL6c6u17Duqxs?cluster=devnet); [a Solana mainnet proof stamp Steady checked](https://explorer.solana.com/tx/4gaYrjAE13UznjJZbXfArg9bJXKtpkJ7mXMsnQXqv2p9A5wAiaopHNRZuMUMaGbivp36aqKRZou6hfUecPv6iw3V) with [its signed verdict](evidence/mainnet/P18Q0z2a.steady.json); [/purchases.json](https://moneyowed.vercel.app/purchases.json); [our code](src/steady.js) |
| **NVIDIA Nemotron** | three NVIDIA-hosted models against the engine on 120 hand-counted service-periods: accuracy, owed credits caught, false claims, time and cost | `node scripts/model-bench.js --model <id>` re-runs it on any model | [write-up, prompt, every answer](evidence/nvidia); [re-run it](evidence/bench) |
| **OpenClaw and Hermes (Mission 09)** | a weekly watch inside your agent that speaks only when money is owed, a window is closing, a saved answer went stale or terms changed; buys Telegraph answers inside a per-run and per-month budget | `agents/install.sh openclaw` | [five recorded runs](evidence/mission09) |
| **Tencent Hunyuan** | a support team's customer requests (refunds, credits, outages) resolved: Hunyuan reads the message and writes the reply, MONEY OWED decides, and a reply with any number not in the decision is replaced | `moneyowed resolve "Jira was down in June 2026..."` | [24 cases, every reply, cost per case](evidence/tencent) |
| **NVIDIA NeMo Agent Toolkit** | a Nemotron agent with the MONEY OWED tools: credit owed, pay or not, and second opinions bought on Telegraph for vendors we do not cover | `nat run --config_file agents/nemo/config.yml --input "..."` | [three jobs, every tool call](agents/nemo) |
| **Claude, Cursor and any MCP client** | 9 tools: check a credit, list incidents, read the terms, draft the claim, ask the miner, pre-pay check, resolve a customer's request, buy a Telegraph answer, list vendors | `claude mcp add moneyowed -- node bin/moneyowed-mcp.js` | [MCP set-up](#from-claude-cursor-or-any-mcp-client) |
| **GitHub Actions** | checks your vendors on the 2nd of each month and opens an issue when a credit is owed | `uses: Jennycruzy/moneyowed@build` | [issue #1](https://github.com/Jennycruzy/moneyowed/issues/1) |
| **Telegram** | `/check jira 2026-09 2000` in chat | [@moneyowed_claims_bot](https://t.me/moneyowed_claims_bot) | |
| **Command line** | every check, the proof re-check, the claim email and the watch list | `node bin/moneyowed.js verify proof.json` | [Command reference](#command-reference) |

---

## The problem

Paid plans at GitHub, Atlassian, Vercel, AWS and others come with a written uptime promise and a credit table. When the vendor misses, the customer is owed a share of the bill. The vendor pays only if the customer files a claim inside a short window (15 to 60 days), in the vendor's format, with the incidents listed. Almost nobody does, so the money expires.

Over the 12 months to October 2026, **12 of the 17 vendors covered here missed their promise at least once: 53 vendor-periods where customers were owed a credit** ([the full record](https://moneyowed.vercel.app/record), also as [CSV](https://moneyowed.vercel.app/record.csv)). For example:

| Vendor, plan | Period | Uptime on covered services | Promise | Credit |
|---|---|---|---|---|
| GitHub Enterprise Cloud | 2026-Q3 | 99.376% (827 min down) | 99.9% | 10% of the quarter |
| GitHub Actions (Enterprise Cloud) | 2026-Q3 | 98.986% (1,343 min down) | 99.9% | 25% |
| Jira Premium | 2026-06 | 98.97% (445 min down) | 99.9% | 25% of the month |
| Sanity Enterprise E1 | 2026-10 | 99.24% (339 min down) | 99.9% | 10% of the month |
| Prisma Pro and above | 2026-09 | 99.75% | 99.95% | 10% of the month |

GitHub Enterprise Cloud missed its 99.9% in every one of the last four quarters.

## Who it is for, and what they do with it

A team that pays for developer and cloud tools. Each month, MONEY OWED tells them which vendor owes them money, how much, and by when. They send the drafted claim, then mark it Sent, Credited or Refused. Ways in:

| Where | What you do |
|---|---|
| **Web** | [Check a vendor](https://moneyowed.vercel.app/check), get the claim text, track it. The [record](https://moneyowed.vercel.app/record) lists every miss in the year. |
| **GitHub Action** | One workflow file. Each month it opens an issue for every credit owed. [Set-up below](#in-your-own-repo-every-month). |
| **Telegram** | `/check github 2026-Q3 6000`, `/owed` (claim windows open now), `/watch jira` (a message when a watched vendor misses in a way that owes a credit). |
| **Browser extension** | Open a vendor invoice in Gmail and click the icon: *"This invoice is $2,000. You are owed $200 (10%) for 2026-10. Claim before paying."* [Download](https://moneyowed.vercel.app/extension.zip) (unzip, then "Load unpacked" in `chrome://extensions`), try it on the [sample invoice](https://moneyowed.vercel.app/sample-invoice). |
| **OpenClaw and Hermes** | `agents/install.sh openclaw` or `agents/install.sh hermes` adds the skill and a weekly job. Your agent messages you only when money is owed, a promise is already missed this period, or your SLA terms change. [Set-up below](#inside-your-agent-openclaw-and-hermes). |
| **AI agents (MCP)** | `node bin/moneyowed-mcp.js` gives Claude, Cursor or any MCP client nine tools: `check_credit`, `list_incidents`, `get_rule_card`, `draft_claim`, `sla_compliance`, `prepay_check`, `resolve_complaint`, `ask_telegraph`, `list_vendors`. [Set-up below](#from-claude-cursor-or-any-mcp-client). |
| **Cloud bill** | Drop an AWS, Google Cloud or Azure bill export on [/bill](https://moneyowed.vercel.app/bill): every month in it is checked on what you paid per service and region. The file stays in your browser. [More below](#from-your-cloud-bill-aws-google-cloud-azure). |
| **Command line** | `node bin/moneyowed.js check jira 2026-06 --spend 1000`, `verify <proof.json>`, `vendors`, `claim <check id>`, `prepay <vendor>`, `watch add / run / list`. [Every command below](#command-reference). |
| **HTTP API** | `POST /api/check`, `GET /check/<id>.json`, `GET /check/<id>/proof.json`, `GET /api/cards/<vendor>`, `GET /api/vendors`. |

### What it is worth, and what it costs

- **Money at stake.** A team paying $2,000 a month to each of the 17 vendors covered (GitHub Enterprise Cloud $6,000 a quarter), about $408,000 a year, was owed credits in **44 vendor-periods worth $14,384** in the record (fourth quarter of 2025 to November 2026), about 3.5% of the spend ([the record](https://moneyowed.vercel.app/record)). Every one of those credits is paid only if claimed in time; unclaimed, it expires.
- **What it costs.** Checking on the site is free, and so are the renewal pack, the claim draft and the proof file. Agents and scripts pay **$0.05 a check**, or **$0.25 for a renewal pack** (a vendor's whole year, every period with its proof file), in USDC over x402, on Base or Solana, with no account ([Agents buy a check](#agents-buy-a-check-x402)). The [pricing page](https://moneyowed.vercel.app/pricing#numbers) shows what has been sold and what each sale cost us, read live from the server's records. MONEY OWED never takes a share of a credit: the customer sends the claim and keeps all of it.
- **What a check costs us.** The decision itself is plain code on records we already hold: no model call. The Telegraph second opinions cost about **$0.04 per check** (median of 30 checks that bought answers on 4 Dec 2026, at most $0.06) ([every purchase](https://moneyowed.vercel.app/purchases.json)); a proof stamp costs about 0.000005 SOL. A check sold over x402 skips the second opinions, so a $0.05 sale costs about a tenth of a cent.
- **Against the services that charge a share** (their published terms, read 4 Dec 2026): [Complaya](https://complaya.ai/prices) charges an annual platform fee plus 20%, 18% or 15% of recovered credits; [SLA Witness](https://slawitness.com/) plans 25% of recovered credits (waitlist). On the Bitbucket year in the [renewal pack](#renewal-pack) ($1,000 of credits) that is $200 plus the platform fee (their tier for spend under $5M), or $250; here it is $0, or $0.25 for the renewal pack bought by an agent. Neither publishes a way to recompute its numbers; every result here has a proof file that does, stamped on Solana. [Pricing page](https://moneyowed.vercel.app/pricing).
- **On mainnet.** Sales over x402, USDC bills and proof stamps already run on Solana and Base mainnet ([the run](#on-mainnet-with-real-usdc)). Telegraph answers switch to mainnet with `MONEYOWED_NETWORK=mainnet` once Telegraph's node offers a mainnet payment, and `moneyowed readiness` says when; more vendors are added on the same rule-card method. The bill import that replaces a typed amount with the real invoice is built ([cloud bill](#from-your-cloud-bill-aws-google-cloud-azure)).

## In your own repo, every month

Add this file and MONEY OWED checks your vendors after each month closes. When a credit is owed and the claim window is still open, it opens an issue with the amount, the deadline and the claim text, ready to send. You need no key and nothing to install.

```yaml
# .github/workflows/sla-credits.yml
name: SLA credits
on:
  schedule: [{ cron: '0 9 2 * *' }]   # the 2nd of each month
  workflow_dispatch:
permissions:
  issues: write
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: Jennycruzy/moneyowed@build
        with:
          vendors: |
            jira:premium=1200
            github=2100
```

One vendor per line as `vendor[:plan][=monthly bill in USD]`. `node bin/moneyowed.js vendors` lists the ids and plans. The run summary shows every vendor, and each check also buys Telegraph SLA answers and links them on its page. This repo runs the same file: [workflow](https://github.com/Jennycruzy/moneyowed/actions/workflows/sla-credits.yml), [the issue it opened](https://github.com/Jennycruzy/moneyowed/issues/1).

## Inside your agent (OpenClaw and Hermes)

```bash
git clone https://github.com/Jennycruzy/moneyowed && cd moneyowed
agents/install.sh openclaw          # or: agents/install.sh hermes, agents/install.sh cron
moneyowed watch add vercel --spend 2000
moneyowed watch add github --spend 6000
moneyowed watch run                 # once now; after that, every Monday 09:00
```

The installer needs Node 22 or newer. It puts the `moneyowed` command on your path with `npm install -g`; if npm's global folder is not writable (common on Linux without sudo), it installs to `~/.moneyowed/npm/bin` instead and prints the line to add to your `~/.bashrc` or `~/.zshrc`. Without the installer, every command below also works from the clone as `node bin/moneyowed.js ...`.

It also copies the skill (`agents/moneyowed/SKILL.md`) and schedules a weekly job that runs the check itself, with no model call. On OpenClaw it is a command automation; on Hermes it is a no-agent cron script. Nothing new means no message. A first run on 26 Nov 2026 looked like this (Vercel's October claim window has since closed, so a run today reports only GitHub):

```
Vercel owes you $200 for 2026-10 (Vercel Enterprise).
  Vercel Services (content serving): 99.9645% uptime against 99.99% promised, 15.8 min of counted outage.
  Last day to claim: 5 Nov 2026 counting from the outage, 30 Nov 2026 counting from the end of the period (4 days left).
  Claim email: moneyowed claim C1rYPuUc   Proof: https://moneyowed.vercel.app/check/C1rYPuUc/proof.json
  Telegraph: 4 answers bought for $0.04; 3 of 3 SLA answers agree it was missed; 1 of 1 contract answers give the same claim window and address (one seller is MONEY OWED's own miner).

GitHub Enterprise Cloud: the promise for 2026-Q4 is already missed, and the period is still running.
  GitHub Enterprise Cloud: 254.3 min of counted outage so far, 132.5 allowed for the whole period; $300 owed at today's count.
```

- **Messages only when something is new:** a credit owed, one reminder when the claim window has 5 days or fewer left, a promise already missed in the period still running, or changed SLA terms (a threshold, credit tier or claim rule). A reworded SLA page with the same terms stays quiet. A check that fails is always reported and retried next run.
- **Budget:** put a Telegraph testnet key in `~/.moneyowed/.env` (`TELEGRAPH_PRIVATE_KEY=0x...`) and each newly owed credit buys SLA and contract answers from other sellers on Telegraph. Spending stops at `moneyowed watch budget --run 0.05 --month 0.20` (the defaults). Without a key it buys nothing.
- **Claim:** `moneyowed claim <check id> --customer "Acme Ltd" --account team-acme` prints the email. You send it.
- **Stale answers:** if the vendor's record changes after the agent told you (a late incident update), the next run says what changed and buys fresh answers once. A credit that disappears after a revision is reported too.
- **Failures are named:** a refused payment or a miner error is listed in the message and costs nothing.

**Mission 09 (Personal Agent):** five runs recorded against live Telegraph on 1 Dec 2026 (a new credit, nothing new, a stale saved answer, no budget, a failed payment), with every purchase and how to reproduce them: [evidence/mission09](evidence/mission09).

## From your cloud bill (AWS, Google Cloud, Azure)

A typed amount gives an estimate; the bill gives the exact credit. Export your bill as CSV (AWS Cost and Usage Report, Google Cloud billing export, or Azure cost details) and drop it on **https://moneyowed.vercel.app/bill**, or run:

```
$ moneyowed bill test/fixtures/bills/gcp-billing-export.csv
GCP bill export: 2 months (read on this machine; only the totals per service were sent)

2026-08: $2,050.00 on covered services in us, us-west1, $108.45 on services with no SLA here
  Compute Engine: 99.5071% vs 99.9% promised, credit 10% of $1,840.00 = $184.00
  $184.00 was owed; the last day to claim was 2026-09-19   https://moneyowed.vercel.app/check/...

2026-09: $2,000.50 on covered services in us, us-west1
  nothing owed

Owed now: $0.00. Missed because nobody claimed in time: $184.00
```

The file is read on your machine (or in your browser on the site) and never uploaded: only the total per covered service and month, and the regions in the bill, go to the check. Each month is checked against the services and regions you actually paid for. Services with no uptime credit (egress, logging, support) are listed with their amount, never dropped silently. Credits, refunds and tax lines are left out. Sample bills in all three formats: [test/fixtures/bills](test/fixtures/bills). `--json` gives the same as data.

## Before you pay a vendor

An agent about to pay for a software plan asks MONEY OWED first. A plan with no SLA is blocked with the vendor's own words. A vendor that missed its promise in 3 or more of the last 6 months (4 quarters for quarterly SLAs) is blocked with the record. Terms that cannot be checked are held. When the payment goes ahead, `--watch` puts the plan on the monthly check, so the uptime you paid for is checked and any credit is claimed.

```
$ moneyowed prepay jira --plan standard --amount 900
DO NOT PAY: Jira Standard, $900
  Jira Standard has no SLA: no uptime promise and no credit if it goes down.
  The SLA text: "Jira (Premium and Enterprise)"
  Plans with an SLA: Jira Premium, Jira Enterprise.

$ moneyowed prepay sanity --plan e1 --amount 3000 --watch
PAY: Sanity Enterprise E1, $3,000
  Sanity missed its promise in 2 of the last 6 months (2026-10, 2026-07); a credit was owed each time.
  Promise: Sanity Service 99.9%.
  2026-10: Sanity Service 99.2417% (338.5 min down)
  2026-07: Sanity Service 99.6581% (152.6 min down)
  Payment: not made (no payment method connected).
  Now watching sanity e1 every month for the uptime it promised.
```

When the bill asks to be paid to a wallet, add `--pay-to 0x...` (and `--chain base` if it is on Base). [AskLens](https://github.com/Sireadell/asklens) checks the address with a fraud scanner on Telegraph first: a flagged wallet is DO NOT PAY whatever the vendor's record, a wallet it cannot check right now is HOLD, and the answer carries the Telegraph answer hash.

Exit code 0 = pay, 3 = block, 4 = hold, so a script or agent can gate the payment on it. The same check is the `prepay_check` tool in the MCP server. Plans with no SLA are listed on each rule card (`no_sla_plans`), each with the sentence from the vendor's SLA text that leaves it out, and the card check fails if that sentence is no longer in the text.

## Resolve a customer's request (Tencent Hunyuan)

For a support team that gets "the service was down, we want our money back": paste the message, get the decision and a reply to send. Tencent Hunyuan reads the message (vendor, plan, period, bill) and writes the reply. MONEY OWED's check makes the decision from the vendor's own incident records and SLA. Code checks the model's reading against the vendor list, works out "last month" and "last quarter" from the date itself, and replaces any reply that uses a number or date that is not in the decision.

It needs your own OpenRouter key. One run on 1 Dec 2026 (the decision and its numbers come from the check and are the same every time; the reply's wording can change):

```
$ export OPENROUTER_API_KEY=sk-or-...
$ moneyowed resolve "Hi, this is Northwind Ltd. Jira was down a lot in June 2026 and our team could not work. We are on Jira Premium and pay 12,000 USD a year. Do we get anything back?"
WINDOW_CLOSED: Jira Premium, 2026-06
  decided by MONEY OWED from Jira's incident records and SLA: https://moneyowed.vercel.app/check/fsvvGBpu

Northwind Ltd. is not eligible for a service credit because the claim window closed on 2026-07-15. The record for
2026-06 shows Jira Premium uptime was 98.97%, below the 99.9% threshold, with 445 covered minutes and a 25% credit
listed as 250 USD, but the decision is WINDOW_CLOSED.

No credit will be applied. You can review the check at https://moneyowed.vercel.app/check/fsvvGBpu and
the proof at https://moneyowed.vercel.app/check/fsvvGBpu/proof.json.

Customer Support

  reply written by tencent/hy4, every number checked against the decision; 2 model calls, $0.0005, 6.4 s
```

The yearly bill is turned into the monthly one ($1,000), so the credit is $250; its last day to claim has passed. Decisions: `ENTITLED`, `NOT_ENTITLED`, `WINDOW_CLOSED`, `PERIOD_OPEN`, `NO_SLA` (the plan has none, with the vendor's sentence), `NOT_COVERED` (a person reviews it; `--telegraph 1` buys a second source on Telegraph) and `NEED_INFO` (what to ask the customer). The same flow is the `resolve_complaint` MCP tool. Any OpenAI-compatible endpoint works: set `MONEYOWED_LLM_BASE` and `--model`.

**Measured on 24 fixed customer messages** ([cases, every reply and cost](evidence/tencent)), each with the right answer written down before the first run: Hunyuan `hy4` and `hy4-flash` both resolve 24 of 24, at $0.00064 and $0.00009 a case, about 5 seconds each. Asked to decide alone from the same incident records and counting rules (120 hand-counted service-periods), `hy4-flash` gets 114 of 120 with 8 of 10 owed credits caught, against the engine's 120 of 120 and 10 of 10; [the full table](evidence/bench#what-it-shows-so-far) also covers `hy4` and the NVIDIA models.

## Renewal pack

A vendor's contract comes up for renewal once a year, and that is when a team can change its terms. [/renewal](https://moneyowed.vercel.app/renewal) makes one page for it: pick the vendor, give what you pay per billing period, and see

- **the year, period by period.** Each row is an ordinary check (same engine, same records, its own proof file): kept or missed, uptime, minutes counted, the credit, and whether its claim window is still open;
- **the money.** Credits over the year, the ones you can still claim with their last days, and the ones whose window has closed;
- **what to raise.** Each point is a clause of the vendor's own SLA, quoted word for word, next to what the year shows about it: credits that are paid only on request, a short claim window, a cap, the uptime promise against the worst period, and what counts as down. If the vendor changed its SLA page during the year, the page says when.

For example, Bitbucket Premium on a $2,000 monthly bill, from Bitbucket's records as of 4 Dec 2026: the promise was missed in 5 of the last 12 months, worth $1,000 in credits. November's $200 can still be claimed until 15 December; the other four windows (15 days after the month) have closed. `GET /api/renewal/bitbucket?spend=2000` gives the same as JSON for an agent that prepares renewals.

## Bring your own SLA (Alchemy, QuickNode, Infura)

Teams that build on a blockchain pay an RPC provider every month, and on enterprise plans the uptime promise and the credits are in their own order form, not on a public page. Paste that section at [/contract](https://moneyowed.vercel.app/contract), pick the chains you pay for (Ethereum, Solana, Base, Polygon, Arbitrum, Optimism), and the check runs exactly as it does for the public SLAs:

- **Your terms, read by plain code.** The uptime promise, each credit band, the claim deadline and any cap are taken from your text, each shown with the words it came from. The result goes through the same card check as the hand-written cards. If a band is missing, the table has a gap, or the promise is only an aim ("we aim for high availability"), nothing is guessed: the page says what it read and why it stopped.
- **Each chain held to it separately.** Downtime is counted from the provider's public status history, only on that chain's mainnet RPC parts (for Infura, the HTTPS and WebSocket JSON-RPC APIs; for QuickNode, `Solana - Mainnet` and so on).
- **The same proof.** The proof file carries your pasted text, the provider's archived records and the card, so `moneyowed verify` recomputes it offline; its fingerprint is stamped on Solana like every other check.

What the providers' own records show over the last 12 months, against a common 99.9% monthly order form (10% below 99.9%, 25% below 99%, 50% below 95%):

| Provider | Month | Chain | Counted outage | Uptime | Credit |
|---|---|---|---|---|---|
| Infura | Mar 2026 | Solana | 17,596 min (WebSocket RPC marked partial outage 19 Mar to 2 Apr, [their record](https://stspg.io/q4y7zy3h64rk)) | 60.58% | 50% |
| Infura | Feb 2026 | Polygon | 750 min | 98.14% | 25% |
| Infura | Jun 2026 | Ethereum, Arbitrum | 308 min each | 99.29% | 10% |
| Alchemy | Jul 2026 | Base | 126 min | 99.72% | 10% |
| Alchemy | Aug 2026 | Solana | 45 min | 99.899% | 10% |
| QuickNode | Mar 2026 | Optimism | 14 min | 99.97% | none |

Your own order form decides: a 99.5% promise or a narrower definition of downtime gives different numbers, and the check shows which. Helius is not offered: its status page keeps no history and does not say which service an incident hit.

```bash
curl -s https://moneyowed.vercel.app/api/contract-check -H 'content-type: application/json' -d '{
  "provider": "infura", "chains": ["solana"], "period": "2026-11", "spend": 4000,
  "sla": "Uptime commitment: at least 99.9% each month. Less than 99.9% but greater than or equal to 99.0%: 10%. Less than 99.0% but greater than or equal to 95.0%: 25%. Less than 95.0%: 50%. Credits must be requested by email within 30 days after the end of the month."
}'
```

## Agents buy a check (x402)

An agent that pays its company's vendors can buy a check the way it buys anything else over x402: no sign-up, no key, $0.05 a check in USDC on Base or Solana.

```bash
curl -i "https://moneyowed.vercel.app/x402/check?vendor=github&period=2026-Q3&spend=6000"
# HTTP/1.1 402 Payment Required, with a PAYMENT-REQUIRED header:
#   exact, eip155:84532 (Base Sepolia), 50000 = $0.05 USDC
#   exact, solana devnet,               50000 = $0.05 USDC, network fee paid by the facilitator
```

Any x402 client pays and retries (`@x402/fetch`, `x402-axios`, Coinbase's agent kits). The paid answer is the same JSON as `/api/check`, plus `proof` (the proof file), `stamp` (its fingerprint on Solana) and `sale` (the payment transaction). Two rules keep it fair to the buyer:

- a request we cannot answer (a vendor we do not cover, a period with no rule card) gets a plain 400 before any price, so nobody pays for an error;
- the payment is verified first, the check is run and saved, and only then is the payment settled. A payment that fails to settle gets a fresh 402, not the result.

First paid run on the live server, 4 Dec 2026: a test buyer wallet we funded paid $0.05 in devnet USDC with the standard `@x402/core` client for [a GitHub 2026-Q3 check](https://moneyowed.vercel.app/check/-0WP0ZMW) and had it back in 3.5 s. The [settlement on Solana](https://explorer.solana.com/tx/4YKF6cvd1CRzYGRQWxPG3ojwN81nXsRkuXaboipSwzZrffgGvN71hRxNfRGA656ZXqkP1N2s8yrjCZkyUDWS6wRA?cluster=devnet) shows the buyer down 0.05 USDC, our wallet up 0.05, and the facilitator paying the network fee. The check's proof fingerprint went to Solana in [its own memo](https://explorer.solana.com/tx/4ZD7FTkgSsQM7xF7UQKd4hgpfAzUcGdRFgPkxwt5CxA2iH77cGUxtoaqMb7KEJGYVUSaj1FceJmYD3mFiskdBhHM?cluster=devnet) before the payment was settled.

### On mainnet, with real USDC

**4 Dec 2026.** A copy of the server run with `MONEYOWED_NETWORK=mainnet` and the [PayAI facilitator](https://facilitator.payai.network) sold the same check, Bitbucket Premium for November 2026 at $2,000 a month, once on each chain. Both came back OWED, the same verdict as the live site. Each buyer was a separate wallet we funded for the run, so every payment shows USDC leaving one wallet and arriving in another:

| Check | Paid | Payment | Proof stamped on Solana mainnet |
|---|---|---|---|
| `ti59FzRs`, OWED | $0.05 USDC on Solana, 2.5 s | [WGzZ6…](https://explorer.solana.com/tx/WGzZ6RwStkvgsafh2XnVWgHcYxhie1Q96HDVBFMuJ1J5gfykvBPFjkQhbdfddmKqgFT2E3vp55kiTsEabGByLtC) | [42SvA…](https://explorer.solana.com/tx/42SvAgDQ1GZqsc8GiternrZNdCo1Vvsf7EYdvktpQYFWDYQkhjwUE66raryAoPJMjX7X4DnWLmN9BrgZiSQBEuXi) |
| `pNfZj9cJ`, OWED | $0.05 USDC on Base, 2.3 s | [0xd635…](https://basescan.org/tx/0xd6351a474aab3abf681627a1090ee8cc33c078931998f490d5fe658612ad8fab) | [63uhm…](https://explorer.solana.com/tx/63uhm9UAKQe2vQkrQUN25mydvXwSUMWK6LpY92PQYd1dzCTf8jXKWjHdQk6CgYNXK57qzH7qQ4jiXDt5MeapM5M1) |
| `nrVceE9w`, OWED: a bill paid in USDC on Base mainnet, read from [its transaction](https://basescan.org/tx/0x4ca6b8aa122092a062da634ae01e01b40728fcd8b8c0ff86ccdb06af86c01daf) (0.30 USDC), credit 0.03 USDC back to the paying wallet | free check | | [4hcpB…](https://explorer.solana.com/tx/4hcpB9koYKALdWmMMJx2PA6bcqCCEquBgM7HrHN51jADkSjBebc3FncnyycW6ouh5nB5a4PiqDBiP6YdY3ovaLcz) |

The three proof files are in [evidence/mainnet](evidence/mainnet). Each one recomputes offline and matches its stamp:

```bash
node bin/moneyowed.js verify evidence/mainnet/ti59FzRs.proof.json --stamp 42SvAgDQ1GZqsc8GiternrZNdCo1Vvsf7EYdvktpQYFWDYQkhjwUE66raryAoPJMjX7X4DnWLmN9BrgZiSQBEuXi --cluster mainnet-beta
# VERIFIED: same verdict, uptime, minutes, credit and deadline as stated.
# STAMPED: this exact proof file was written to Solana at 2026-12-04T20:46:31.000Z.
```

**A renewal pack for an agent.** `GET /x402/renewal/<vendor>?spend=2000` is $0.25 in the same way: the vendor's last 12 months (or 4 quarters) against its own SLA, the credits still claimable and the clauses to raise, as in the [renewal pack](#renewal-pack). Every period in it is saved as an ordinary check with its own proof file and Solana stamp, and each row of the answer links its check, proof and stamp. An unknown vendor or a bad amount is refused before any price, and the payment is settled only after every period is saved.

Every sale is public at [`/sales.json`](https://moneyowed.vercel.app/sales.json) and on the [evidence page](https://moneyowed.vercel.app/evidence#sales), each with its transaction. Settings: `MONEYOWED_SELL_PRICE` (default 0.05), `MONEYOWED_SELL_RENEWAL_PRICE` (default 0.25), `MONEYOWED_SELL_BASE` and `MONEYOWED_SELL_SOLANA` (the wallets paid; by default the Telegraph and Solana keys' own addresses), `X402_FACILITATOR` (default `https://x402.org/facilitator`), `MONEYOWED_SELL=off`. With `MONEYOWED_NETWORK=mainnet` the offers move to Base and Solana mainnet; set `X402_FACILITATOR` to one that settles mainnet, such as `https://facilitator.payai.network` (used for the run above).

## From Claude, Cursor or any MCP client

From a clone (after `npm install`), add the server to your client's MCP config. For Claude Desktop that is `claude_desktop_config.json`; for Cursor, `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "moneyowed": { "command": "node", "args": ["/full/path/to/moneyowed/bin/moneyowed-mcp.js"] }
  }
}
```

For Claude Code: `claude mcp add moneyowed -- node /full/path/to/moneyowed/bin/moneyowed-mcp.js`.

The same server runs inside NVIDIA's NeMo Agent Toolkit: see [agents/nemo](agents/nemo) for the config, set-up and three recorded agent runs.

Then ask, for example, *"Did GitHub owe us a credit for 2026-Q3 on a $6,000 bill?"* or *"Should we buy Jira Standard for $900?"*. The tools:

| Tool | What it returns |
|---|---|
| `check_credit` | verdict, uptime, minutes counted, credit and last day to claim for one vendor and period, with the proof link |
| `list_incidents` | every incident in the period, each marked counted or not, with the reason |
| `get_rule_card` | the vendor's promise, credit tiers, cap and claim rules, each with the SLA sentence it comes from |
| `draft_claim` | the claim email for a check, ready to send, with where to send it and AskLens's check of that link |
| `sla_compliance` | the answer our Telegraph miner gives for `SLA_COMPLIANCE_GENERAL` |
| `prepay_check` | PAY, DO NOT PAY or HOLD for a plan you are about to buy, with the reason; give `pay_to` and AskLens checks the wallet first |
| `resolve_complaint` | a customer's message about an outage, refund or credit: the decision (ENTITLED, NOT_ENTITLED, WINDOW_CLOSED, NO_SLA, NOT_COVERED, NEED_INFO), the amount and last day to claim, and a reply ready to send (needs `OPENROUTER_API_KEY`) |
| `ask_telegraph` | buys one answer from Telegraph's ranked miners (about $0.01, your own testnet key in `~/.moneyowed/.env`, capped by `MONEYOWED_TELEGRAPH_DAY_USD`, default $0.10 a day), for vendors and questions MONEY OWED does not cover; each purchase is logged in `~/.moneyowed/telegraph-purchases.jsonl` |
| `list_vendors` | vendor ids and plans |

## Command reference

Run from a clone as `node bin/moneyowed.js <command>`, or as `moneyowed <command>` after `agents/install.sh` (or `npm install -g .`). Vendor ids and plans come from `moneyowed vendors`. Periods are `YYYY-MM` for monthly SLAs and `YYYY-Qn` for quarterly ones.

| Command | What it does |
|---|---|
| `check <vendor> <period> [--plan p] [--spend 6000] [--paid-in ETH] [--region us-east-1]` | checks one vendor-period and prints the verdict, credit (in the coin the bill was paid in, priced in dollars by Argus on Telegraph), last day to claim and the links to the page and proof file |
| `verify <proof.json> [--stamp <solana tx>]` | re-runs the decision offline from the records inside a proof file; prints `VERIFIED` or what differs. `--stamp` also reads the fingerprint written to Solana when the check was made and confirms it is this exact file, with the block time |
| `bill <export.csv> [--json]` | reads an AWS Cost and Usage Report, Google Cloud billing export or Azure cost details CSV on your machine and checks every month in it on the exact spend per service and region; only the totals leave your machine |
| `vendors` | lists vendor ids, plans and SLA period (month or quarter) |
| `readiness [--json]` | is this setup safe to spend money: network, spending limits, keys, key files and the Solana balance; signs and pays nothing (exit 0 ready, 1 not ready) |
| `claim <check id> [--customer name] [--account id]` | prints the claim email for a check |
| `resolve "<customer message>" [--json] [--model tencent/hy4] [--telegraph 1]` | resolves a customer's credit or refund request: decision, amount, last day to claim and a reply ready to send; `--telegraph 1` buys a second source on Telegraph for a vendor MONEY OWED does not cover (needs `OPENROUTER_API_KEY`) |
| `prepay <vendor> --plan p [--amount 2000] [--region r] [--watch] [--json]` | PAY / DO NOT PAY / HOLD before buying a plan (exit 0 / 3 / 4); `--watch` adds the plan to the monthly check |
| `watch add <vendor> [--plan p] [--spend 2000] [--region r]` | adds a vendor you pay to the watch list (`~/.moneyowed`) |
| `watch remove <vendor>` / `watch list` | edits or shows the watch list |
| `watch budget --run 0.05 --month 0.20` | caps what each run and each month may spend on Telegraph answers |
| `watch run [--silent-token NO_REPLY] [--dry-run 1]` | checks every watched vendor and prints only what is new; prints nothing (or the silent token) when nothing is |

Every command talks to the public API at `https://moneyowed.vercel.app`. Use `--api http://127.0.0.1:8787` or `MONEYOWED_API` to point it at your own server. The public API allows about 10 checks a minute per address; the CLI and MCP server wait and retry when they hit that limit.

## How Telegraph is used

MONEY OWED is both a buyer and a seller on Telegraph.

**As a buyer (every check).** The app pays $0.01 per answer, in test USDC on Solana devnet (below), or through Telegraph's escrow path when Solana is off or refused, and stores each purchase with the miner, route, cost, latency and answer hash ([all purchases](https://moneyowed.vercel.app/purchases.json)):
- `SLA_COMPLIANCE_GENERAL`: one answer from Telegraph's own routing, the two best-ranked SLA miners on Telegraph that are not ours, asked by name (the next one down when a miner cannot be reached; a fixed list can be set in `SLA_SECOND_OPINION_MINERS`), and our own miner (labelled as ours). Each is shown beside the contract-scoped result, with disagreements explained. The verdict always comes from the vendor's records and contract, never from a bought answer.
- **Paid in USDC on Solana.** The node's payment offer lists Solana devnet beside escrow. With `TELEGRAPH_PAY=solana` and a Solana devnet wallet holding test USDC, the app signs a USDC transfer to Telegraph's own pay-to address through that offer ([src/solanapay.js](src/solanapay.js), the official `@x402/svm` client). Telegraph's facilitator pays the network fee and submits it, and the answer comes back with the transaction. Each Solana-paid answer shows "USDC on Solana devnet" on the check page, linked to its transaction, and the transaction is kept in the purchase log. If the Solana payment is refused, the same question is paid through escrow and the reason is kept. First live payment, 3 Dec 2026: 0.01 USDC for an `SLA_COMPLIANCE_GENERAL` answer from miner 6198 ([transaction](https://explorer.solana.com/tx/cw4LqRCmw5S3mXMPBruaC5jxx1cwKn2M8X2KLjfGsRw9ShxxHLL9rDxSDub12RuKrf4FrP7wsAHQW5Mid3BD7JW?cluster=devnet)).
- `CONTRACT_OBLIGATION_AUDIT_GENERAL`: the vendor's own claim clause. The page shows whether each answer gives the same claim window and the same place to send the claim.

Spending is capped per user and per day. A fresh answer to the same question is reused for an hour instead of being bought twice.

**As a seller (miner 6198, YAML id 2611217).** The same engine answers four intents for any Telegraph buyer: `SLA_COMPLIANCE_GENERAL`, `SERVER_UPTIME_MONITOR_GENERAL`, `API_HEALTH_CHECK_GENERAL` and `CONTRACT_OBLIGATION_AUDIT_GENERAL`. For contract questions it reads each duty sentence (party, duty, deadline, condition, amounts, the clause quoted) and compares any stated facts with it. It also works three kinds of question all the way through:
- **SLA credit cases** (a monthly uptime target, credit tiers, exclusions, a claim window and what happened): minutes in the month, counted and excluded outage minutes (customer equipment, power or configuration; maintenance with enough notice), uptime, the credit tier, any add-on for a long outage, whether the claim was filed in time, and whether the credit claimed is right. Lost sales or slowness are not what an uptime SLA pays, and the answer says so.
- **Minimum-quantity duties** ("at least 1,000 units a quarter"): each period against the minimum, the shortfall, and whether a carry-forward clause changes it.
- **Questions with no contract text**: the answer says no clause was given and names what decides the duty, deadline, exception and breach outcome for that topic. It never invents a clause.

**Thirty-five more miners (Part 2)** answer the questions an outage, a cyber incident or a payment raises: see [Part 2](#part-2-thirty-five-miners-for-incident-and-payment-questions).

**Services with no published history (Strike Finance's API).** Strike publishes no SLA and no incident history, so the miner measures it itself. Once a minute our server requests `https://api.strikefinance.org/v2/l3/snapshot?symbol=BTC-USD` and keeps the result. A minute counts as down when there is no answer within 8 s, a status other than HTTP 200, or a body that is not valid JSON. Minutes we did not probe are left out, never counted as up. The verdict is against a 99.9% reference target, and the answer says it is a reference, not a contract. While the probe history is shorter than the period asked about, the answer gives the number of probes and the time it is measured from. Every probe is public: [/miner/probes/strike](https://moneyowed.vercel.app/miner/probes/strike) (`?hours=1` to `720`). Code: [src/venues.js](src/venues.js).

Every number in these answers is worked out in code ([src/slacredit.js](src/slacredit.js), [src/contractcases.js](src/contractcases.js), [src/obligations.js](src/obligations.js)); no model is called.

**Bought by others, not only by us.** Telegraph's own public records show who paid this miner. In the 360 hours to 7 Dec 2026, Telegraph routed 123 paid asks to it: 42 from our app's wallet and **59 from 16 other wallets** (33 `SLA_COMPLIANCE_GENERAL`, 20 `CONTRACT_OBLIGATION_AUDIT_GENERAL`, 6 `API_HEALTH_CHECK_GENERAL`), all answered. 12 of them are Argus's paid checks of Strike's API (6 API health, 6 Strike SLA over the last 24 hours), matching [its code](https://github.com/softalpha0/argus/blob/telegraph-s2/server/src/telegraph/venueHealth.ts), and 1 is AskLens Buyer's weekly credits-owed check; we do not know who the other buyers are; each ask's signal hash shows the paying wallet at `https://devnode.telegraphprotocol.com/engine/v1/signal/<hash>`. Re-count it yourself, no key needed: `node scripts/independent-buyers.js --hours 360` ([last result](evidence/telegraph/independent-buyers.json)).

The app buys from the miner the same way as from everyone else, so the seller is used by a real product: by 7 Dec 2026 the app had sent 169 requests through Telegraph and paid for 121 answers from 15 miners ($1.21 in test USDC; 76 SLA, 41 contract, 4 coin prices from Argus), 46 of them paid on Solana devnet; 43 of those paid answers came from our miner (listed as 2611217 until 3 Dec, 6198 since), each one labelled as ours on the result page and listed in [/purchases.json](https://moneyowed.vercel.app/purchases.json). Its registration, the daily public accuracy check (17 of 17 hand-counted vendor-months) and our evaluation material (443 pairs in three pools) are in **[moneyowed-sla](https://github.com/Jennycruzy/moneyowed-sla)**.

**New to Telegraph?** [Sell an answer on Telegraph](docs/sell-an-answer-on-telegraph.md) walks through how we built, registered and priced this miner, with the mistakes that cost us points.

## How it decides

- **Incident history.** Each vendor's own public status history: Statuspage incidents with per-component status changes, AWS Health history, the Google Cloud incident feed and Azure post-incident reviews. It is refreshed hourly, and every file is archived exactly as fetched, with its sha256.
- **Rule cards.** One card per vendor plan, written from the vendor's SLA text: which services are covered, the promise, the credit tiers, the cap, and the claim deadline and channel. Every number on a card sits next to a word-for-word quote, and a checker confirms that each threshold, tier, credit and deadline appears in its quote. The SLA pages are re-read nightly. A changed page is accepted only if every quoted sentence is still on it word for word; otherwise checks for that vendor stop with `TERMS_CHANGED` rather than give an old answer.
- **Counting.** Only time the vendor itself marked a covered service as down counts: Statuspage `partial_outage` or `major_outage` on a covered component, AWS "service disruption", Google `SERVICE_OUTAGE`, or an Azure review stating the service was unavailable. Degraded performance and scheduled maintenance do not count, which is what the contracts say. Overlaps are merged, and regions are matched for AWS, Google Cloud and Azure.
- **Decision.** Plain code computes covered minutes, uptime, credit tier, cap and deadline. No language model sets a number.

**Tested against hand-checked truth.** For each vendor-period in a sample drawn with a fixed seed, every incident was read by hand against the card before the engine ran. The first run scored 93.7%. The one cause was degraded time counted as down. The fix and a fresh sample were logged in advance, and the second run matched **57 of 57** service-periods on verdict, credit tier and minutes. Details: [/evidence](https://moneyowed.vercel.app/evidence).

**Against NVIDIA models.** The same 120 hand-counted service-periods were given to three NVIDIA-hosted Nemotron models, each with the vendor's incident records, the rule card and the counting rules ([full write-up, prompt and every answer](evidence/nvidia)):

| | All three marks right (verdict, tier, minutes) | Owed credits caught | Said owed when not | Median time per question |
|---|---|---|---|---|
| MONEY OWED rules engine | **120 / 120** | **10 of 10** | **0** | no model call |
| Nemotron 3 Ultra 550B | 116 / 120 | 8 of 10 | 1 | 42 s |
| Nemotron 3.5 Lightning 30B | 110 / 120 | 6 of 10 | 1 | 50 s |
| Nemotron 3.5 Bolt E4B | 61 / 120 | 9 of 10 | 4 | 0.6 s |

A missed credit loses the money and a false one sends a claim the vendor refuses, so the decision stays in plain code that reads the vendor's own records.

## Vendors covered

GitHub Enterprise Cloud, Jira, Confluence, Jira Service Management, Bitbucket, Vercel, DigitalOcean, Twilio, Linode (Akamai), Mailgun, Sanity, Prisma, Mapbox, Buildkite, AWS, Google Cloud and Microsoft Azure (per service and region). Strike Finance's API is measured by our own probes instead (see [How Telegraph is used](#how-telegraph-is-used)). Vendors left out, and why (no credit SLA, or no incident history a program can read), are listed on [/evidence](https://moneyowed.vercel.app/evidence#not-covered).

## Public updates

- 21 Nov 2026: the GitHub and Jira numbers ([X](https://x.com/jennyoliver57/status/2124184069105705459))
- 23 Nov 2026: the app, the miner and the evaluation pairs, with three findings for other SLA builders ([Telegraph Discord](https://discord.com/channels/1438396125609463881/1574417365095948360/1574417365095948360))
- 25 Nov 2026: Sanity's October miss and its closing claim window, plus live uptime and API health answers ([X](https://x.com/jennyoliver57/status/2125708225823556027), [Telegraph Discord](https://discord.com/channels/1438396125609463881/1574417365095948360/1575267771506360472))
- 27 Nov 2026: two builders checked the maths by hand, the last day to claim, and months still in progress ([X](https://x.com/jennyoliver57/status/2126298275871420621))
- 3 Dec 2026: Argus and MONEY OWED use each other's miners, and Strike's API is measured by our own probes ([X](https://x.com/jennyoliver57/status/2128552296380277172), [Telegraph Discord](https://discord.com/channels/1438396125609463881/1575163695703527544/1578086334780674189))

**Checked by other builders.** Two Telegraph builders tested MONEY OWED from a fresh clone and the live miner:
- [Issue #2](https://github.com/Jennycruzy/moneyowed/issues/2): `npm test` failed on a fresh clone because the test data was not in the repo. Fixed in [38e0749](https://github.com/Jennycruzy/moneyowed/commit/38e0749); a fresh clone now passes every test.
- [Issue #3](https://github.com/Jennycruzy/moneyowed/issues/3): three claim-window dates read a day late or gave only one reading of the SLA. The tester found the uptime maths correct in every case tried. Fixed in [38e0749](https://github.com/Jennycruzy/moneyowed/commit/38e0749).
- [Issue #4](https://github.com/Jennycruzy/moneyowed/issues/4) (@Sireadell): a full test of the site found nine problems, among them 100% uptime shown as "1%", a claim header one day off from the last day to claim, and claim times that did not add up to the minutes counted. All nine are fixed in [e66607e](https://github.com/Jennycruzy/moneyowed/commit/e66607e); the reply lists each fix.
- A second team reproduced GitHub 2026-Q3 (99.3761%, breached) and the **Non-compliant** contract result exactly as described above, and asked to route its vendor due-diligence and work-verification requests to this miner's `SLA_COMPLIANCE_GENERAL` and `CONTRACT_OBLIGATION_AUDIT_GENERAL` intents.

## Run it yourself

Node 22 or newer.

```bash
npm install
npm test                           # unit and replay tests
npm run collect                    # 13 months of vendor history into data/, archived with hashes
npm run record                     # the year view on the home page, from that history
node scripts/sla-sync.js --check   # re-read the SLA pages the cards quote and check every quote
npm start                          # http://127.0.0.1:8787
```

Some Part 2 miners read stored public records, pulled like this; the rest read their sources live ([guide](docs/part-2-miners.md#run-them-yourself)):

```bash
node scripts/links-austender.js 2025-12 2026-12   # Australian federal contract notices
node scripts/links-documents.js                   # the Australia Post list
node scripts/status-build.js --collect            # provider status records
node scripts/links-check.js                       # re-read the page behind every company link
node src/sanctionsbuild.js data/sanctions         # US, EU, UN and UK sanctions lists
python3 src/ukregister.py data/registry           # UK company register (a large monthly file)
```

The repo ships the SLA texts (`data/sla`) and the test fixtures, not the incident history, so run `npm run collect` once before `npm start`: it reads the vendors' public status histories into `data/`. The full run fetches every incident of all 17 vendors over 13 months, one by one, so the first run is long (7 of the 17 vendors took 30 minutes on a small server). To try it in a minute, collect a few vendors by id: `node scripts/collect.js jira sanity` (about 30 s per vendor), then `npm start` and check Jira 2026-06 on http://127.0.0.1:8787/check. Settings (all optional, in `.env` or the environment):

| Setting | Default | What it does |
|---|---|---|
| `TELEGRAPH_PRIVATE_KEY` | none | a Sepolia test wallet with test USDC deposited in Telegraph escrow; without it the app buys no answers and everything else works |
| `TELEGRAPH_PAY` | `escrow` | the chains to pay each answer on, in order: `solana`, `base` or `solana,base`. A chain that cannot pay (no offer, unfunded, refused) hands the answer to the next, and escrow comes last |
| `BASE_PRIVATE_KEY` | the escrow key | the wallet that pays in USDC on Base Sepolia, holding test USDC from [faucet.circle.com](https://faucet.circle.com); Telegraph pays the gas, so it needs no ETH |
| `SOLANA_PRIVATE_KEY` | none | a Solana devnet wallet (base58 secret key) holding test USDC from [faucet.circle.com](https://faucet.circle.com); Telegraph pays the network fee, so it needs no SOL |
| `TELEGRAPH_NODE` | `https://devnode.telegraphprotocol.com/engine` | the Telegraph node to buy from |
| `SEPOLIA_RPC` | `https://ethereum-sepolia-rpc.publicnode.com` | RPC for escrow and receipts |
| `OWN_SLA_MINER_ID` | none | your own miner's id (comma-separated if Telegraph has listed it under more than one; the first is pinned), so its answers are labelled as yours |
| `SLA_SECOND_OPINION_MINERS` | not set | comma-separated SLA miner ids or names each check asks directly, beside Telegraph's own routing and your own miner. Not set: the two best-ranked SLA miners on Telegraph's public ranking that are not yours, read hourly |
| `LIMIT_PER_USER_USD` / `LIMIT_DAILY_USD` | `0.2` / `3` | Telegraph spend caps per visitor per day and for the whole server per day |
| `MONEYOWED_NETWORK` | `testnet` | which money this setup pays with: `testnet` or `mainnet`; offers on the other kind of network are refused before signing ([MAINNET.md](MAINNET.md)) |
| `SOLANA_STAMP_KEY` | `SOLANA_PRIVATE_KEY` | the wallet that writes each check's proof fingerprint to Solana (a memo, about 0.000005 SOL); it needs SOL, not USDC. `MONEYOWED_STAMP=off` turns stamping off, `MONEYOWED_STAMP_DAY` (default 500) caps stamps a day |
| `MONEYOWED_MAX_ASK_USD` | `0.05` | the most one Telegraph answer may cost; a dearer offer is refused and recorded |
| `TELEGRAM_BOT_TOKEN` | none | for `npm run bot` |
| `PORT` / `HOST` / `PUBLIC_URL` | `8787` / `127.0.0.1` / none | where the server listens and the address it puts in links |
| `MONEYOWED_DATA` / `MONEYOWED_CARDS` | `data` / `cards` | incident archive and rule-card folders |
| `MONEYOWED_HOME` | `~/.moneyowed` | watch list, budget and key for `watch` |
| `MONEYOWED_API` | the public API | server the CLI and MCP server call |
| `OPENROUTER_API_KEY` | none | for `moneyowed resolve` and the `resolve_complaint` MCP tool (Tencent Hunyuan through OpenRouter) |
| `MONEYOWED_LLM_BASE` / `MONEYOWED_LLM_MODEL` | OpenRouter / `tencent/hy4` | any OpenAI-compatible endpoint and model for `resolve` |
| `MONEYOWED_TELEGRAPH_DAY_USD` | `0.10` | daily cap on Telegraph answers bought by the MCP tool `ask_telegraph` and `resolve --telegraph 1`, using `TELEGRAPH_PRIVATE_KEY` from `~/.moneyowed/.env` |
| `NVIDIA_API_KEY` | none | for the [NeMo agent](agents/nemo) and `scripts/model-bench.js` on NVIDIA's API |
| `MODEL_API_KEY` | none | key for `scripts/model-bench.js` on any OpenAI-compatible API ([how to re-run the model test](evidence/bench)) |

Before spending real money, run `moneyowed readiness` (network, limits, keys and balance; it signs and pays nothing). [MAINNET.md](MAINNET.md) covers the move to real money, [SECURITY.md](SECURITY.md) the protections, and [RUNBOOK.md](RUNBOOK.md) health checks, common failures, deploys and backups. The [code map](docs/code-map.md) says what every file and web address does.

MONEY OWED drafts claims and never sends them. MIT licence.
