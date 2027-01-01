# Code map

What every file does, and every web address the server answers. For the questions the Part 2 miners answer, see [the miners' guide](part-2-miners.md). `npm test` runs everything, and one of the tests fails when a file, miner or route is missing from these documents.

## Source files

### Checking a credit

| File | What it does |
|---|---|
| [engine.js](../src/engine.js) | the credit decision: rule card and incident history in, verdict, amount and deadline out |
| [uptime.js](../src/uptime.js) | uptime of one vendor over one period |
| [cards.js](../src/cards.js) | loads the rule cards in `cards/` |
| [slatext.js](../src/slatext.js) | takes the text out of an SLA page |
| [store.js](../src/store.js) | the incidents of each vendor, in one form |
| [archive.js](../src/archive.js) | keeps each fetched file as it came, with its sha256 |
| [vendors.js](../src/vendors.js) | the vendors covered |
| [proof.js](../src/proof.js) | proof files, and the code that recomputes them |
| [stamp.js](../src/stamp.js) | writes a proof's fingerprint to Solana |
| [claim.js](../src/claim.js) | drafts the claim |
| [claimlinks.js](../src/claimlinks.js) | where each claim is sent |
| [renewal.js](../src/renewal.js) | the renewal pack |
| [prepay.js](../src/prepay.js) | the check before a plan is bought |
| [watch.js](../src/watch.js) | the monthly check of the vendors you pay |
| [bill.js](../src/bill.js) | reads a cloud bill export |
| [usdcbill.js](../src/usdcbill.js) | reads a bill paid in USDC from the chain |
| [byosla.js](../src/byosla.js) | a pasted SLA from an RPC provider |
| [venues.js](../src/venues.js) | services with no published history, which are measured every minute |
| [resolve.js](../src/resolve.js) | resolves a customer's message about an outage or credit |
| [lib/intervals.js](../src/lib/intervals.js) | merges overlapping outage times |
| [lib/time.js](../src/lib/time.js) | months and quarters, in UTC |
| [sources/statuspage.js](../src/sources/statuspage.js) | reads Statuspage histories |
| [sources/clouds.js](../src/sources/clouds.js) | reads the AWS, Google Cloud and Azure histories |

### Website, bot and data

| File | What it does |
|---|---|
| [server.js](../src/server.js) | the web server, the API and every miner route |
| [landing.js](../src/landing.js) | the home page |
| [pages.js](../src/pages.js) | the other pages |
| [minerlist.js](../src/minerlist.js) | the thirty-five Part 2 miners as the /miners page shows them: id, endpoint, intent, source and questions to start from |
| [views.js](../src/views.js) | the shared page frame |
| [partners.js](../src/partners.js) | one page per partner entry |
| [bot.js](../src/bot.js) | the Telegram bot |
| [db.js](../src/db.js) | the local database |

### Buying and selling on Telegraph

| File | What it does |
|---|---|
| [telegraph.js](../src/telegraph.js) | buys answers |
| [evidence.js](../src/evidence.js) | compares bought answers with our own result |
| [solanapay.js](../src/solanapay.js) | pays on Solana |
| [basepay.js](../src/basepay.js) | pays on Base |
| [steady.js](../src/steady.js) | has Steady check a Solana payment before it is handed over |
| [networks.js](../src/networks.js) | which networks this setup may pay on |
| [readiness.js](../src/readiness.js) | the readiness check |
| [sell.js](../src/sell.js) | sells a check over x402 |
| [argus.js](../src/argus.js) | coin prices from Argus |
| [asklens.js](../src/asklens.js) | link and wallet checks from AskLens |

### Miner 6198

| File | What it does |
|---|---|
| [miner.js](../src/miner.js) | SLA questions in plain words |
| [obligations.js](../src/obligations.js) | who owes what in a contract |
| [contractcases.js](../src/contractcases.js) | credit cases and minimum quantities |
| [contractfacts.js](../src/contractfacts.js) | payment schedules and audit dates |
| [slacredit.js](../src/slacredit.js) | short SLA credit cases |
| [probe.js](../src/probe.js) | live uptime and API checks; private addresses are refused |
| [httpfacts.js](../src/httpfacts.js) | what an HTTP reply means |

### Part 2 miners

| File | What it does |
|---|---|
| [links.js](../src/links.js) | 7116: who buys from whom |
| [pocheck.js](../src/pocheck.js) | 7116: purchase order checks |
| [poterms.js](../src/poterms.js) | 7116: early-payment terms worked out to the day, an invoice in another currency than its order, and why duties are split |
| [ordersheet.js](../src/ordersheet.js) | 7116: an order quoted as an ERP export |
| [orderextract.js](../src/orderextract.js) | 7116: an order quoted as a labelled extract |
| [quotes.js](../src/quotes.js) | 7116: supplier quotes brought to one unit |
| [orderrecords.js](../src/orderrecords.js) | 7116: order records in the question |
| [provider.js](../src/provider.js) | 7141 and 7142: a provider's own incident record |
| [statusstore.js](../src/statusstore.js) | 7141 and 7142: how that record is kept |
| [told.js](../src/told.js) | Several miners: facts told in everyday wording (ticket times, a credit per hour, approvals, two prices, checks at an interval, a stated rule and its reading), general questions, and a second try when a name or number was written loosely |
| [figures.js](../src/figures.js) | Several miners: uptime from counts, a mean of several lengths, payments against a total, a tax rate, a discount, a statement against a ledger, an 8-K due date, plain definitions when nothing else answers |
| [told2.js](../src/told2.js) | Several miners: tickets answered in time, split orders, lines against a total, one invoice entered twice, an 8-K filed on a date, an account in another country, a link that shows another address, private orders, the length of one incident |
| [judged.js](../src/judged.js) | Several miners: decisions whose evidence is in the question. A supplier with its failed checks, a party beside a quoted list entry, DMARC alignment, declined card checks and test cards, an invoice already paid, a minimum charge per visit, a rate fixed in the order, void postings |
| [casual.js](../src/casual.js) | Every miner: questions typed the everyday way. Names in small letters, a target without its % sign, and rules and sums that need no lookup |
| [everyday.js](../src/everyday.js) | Short everyday questions, second part: approval limits, split orders, uptime and nines, invoice sums, loan payments, room to borrow, refunds to another card, online returns, late trains and lost bags |
| [orderagainst.js](../src/orderagainst.js) | 7116: an order set against its receipt and invoice, and who supplies whom from published statements |
| [worked.js](../src/worked.js) | Several miners: answers worked out from the figures the question states (approval limits, credit bands, business hours, downtime between two times, tax inside a total, two records that differ) |
| [statedcheck.js](../src/statedcheck.js) | 7141 and 7142: readings given in the question |
| [slaterms.js](../src/slaterms.js) | 7115: an SLA worked out from the question |
| [slacases.js](../src/slacases.js) | 7115: incident times and other measures |
| [upptime.js](../src/upptime.js) | 7115: Upptime's published summary |
| [filings.js](../src/filings.js) | 7716: SEC filings |
| [vendor.js](../src/vendor.js) | 7723: supplier checks |
| [vendorpacket.js](../src/vendorpacket.js) | 7723: a vendor packet judged on the evidence written in the question |
| [sanctions.js](../src/sanctions.js) | 7761: matching against the lists |
| [sanctionsbuild.js](../src/sanctionsbuild.js) | 7761: fetches the four lists |
| [triage.js](../src/triage.js) | 7762: which flaw to fix first |
| [cve.js](../src/cve.js) | 7763: one CVE |
| [mailsec.js](../src/mailsec.js) | 7764: email spoofing |
| [registry.js](../src/registry.js) | 7765: company registers |
| [registers.json](../src/registers.json) | 7765: the name of each register, by the code the LEI record uses |
| [ukregister.py](../src/ukregister.py) | 7765: loads the UK register |
| [dnscert.js](../src/dnscert.js) | 7770 and 7771: DNS and certificates |
| [secreview.js](../src/secreview.js) | 7775: packages, keys, settings, headers |
| [ipcheck.js](../src/ipcheck.js) | 7776: IP reputation |
| [ipowner.js](../src/ipowner.js) | 7776: which network an address belongs to, from IPtoASN's public-domain table |
| [linkcheck.js](../src/linkcheck.js) | 7777: links listed for phishing or malware |
| [invoicematch.js](../src/invoicematch.js) | 7778: invoice against order, receipt, ledger or payment |
| [invoicecases.js](../src/invoicecases.js) | 7778: duplicate billing, a payment in the wrong currency, cases against pieces, budget transfers, and invoices that lack what an entry needs |
| [invoicesums.js](../src/invoicesums.js) | sums a line-by-line match misses: several deliveries, several payments and credit notes, one invoice posted or paid twice, a payment after its due date, one invoice carried at two amounts |
| [invoicecalc.js](../src/invoicecalc.js) | what is paid out on a bill after the payer's deductions (retention, advance recovery, tax withheld), and a subscription billed from a day before it was switched on: monthly charge, months billed without service, corrected schedule |
| [invoicefx.js](../src/invoicefx.js) | an invoice in another currency: every stated conversion recomputed, the realised exchange gain or loss between the booking rate and the payment rate, and the ledger postings; with one rate only, the conversion is checked and no gain or loss is made up |
| [unitchecks.js](../src/unitchecks.js) | the public check log behind `/checks` and `/checks.json`: one run asks each miner its first example, the log keeps 30 days, and the summary shows checks, answers, times and every miss |
| [general.js](../src/general.js) | general questions in a miner's subject (what a blanket order is, what pct=50 does, what three nines allows), answered from the published rule when the miner found nothing to check; SEC filing deadlines worked out from stated dates |
| [paycheck.js](../src/paycheck.js) | 7780: card prefixes, routing numbers, IBANs and SWIFT codes |
| [fx.js](../src/fx.js) | 7973: currency conversion at the ECB reference rate |
| [chain.js](../src/chain.js) | 7979, 7976 and 7974: transactions, claimed transfers and balances on nine networks |
| [netfee.js](../src/netfee.js) | Network fee: gas price and the cost of common actions on nine networks |
| [supply.js](../src/supply.js) | Token supply: how many of a token exist, read from its contract on each network |
| [rates.js](../src/rates.js) | Lending rate: published rates, late-payment interest by law, loan sums |
| [economy.js](../src/economy.js) | Economic figures: inflation, unemployment, output and policy rates by country |
| [product.js](../src/product.js) | Product code: check digits of barcodes, ISBN, IMEI and VIN, and what open records hold for them |
| [past.js](../src/past.js) | Reads a chain as it was: a block by number or day, and what a contract said then, when two nodes agree |
| [credit.js](../src/credit.js) | Credit figures: score scales, debt-to-income, credit use |
| [cardrisk.js](../src/cardrisk.js) | Card payment risk: signs of a chargeback, and a shop's chargeback rate |
| [disruption.js](../src/disruption.js) | Travel claim: live status of US airports and four city networks, and the sums airlines owe under EU, UK and US rules |
| [airports.js](../src/airports.js) | 3,268 airports with their place, from OurAirports (public domain), for distances |
| [returns.js](../src/returns.js) | Return window: last day, conditions and refund of a purchase |
| [fare.js](../src/fare.js) | Ticket refund: what a fare's terms give back and what a change costs |
| [delivery.js](../src/delivery.js) | 7975: delivery windows, lateness and carriers' service times |
| [financials.js](../src/financials.js) | 7977: filed accounts, ratios and crypto market values |
| [payrisk.js](../src/payrisk.js) | 7978: signs of payment fraud |
| [paybuild.js](../src/paybuild.js) | 7780: builds the card and routing number lists |

## Scripts

| File | What it does |
|---|---|
| [collect.js](../scripts/collect.js) | fetches the incident history of every vendor |
| [rebuild.js](../scripts/rebuild.js) | rebuilds the incidents from the archive, with no network |
| [record.js](../scripts/record.js) | builds the year view |
| [sla-sync.js](../scripts/sla-sync.js) | re-reads the SLA pages and checks every quote |
| [check-cards.js](../scripts/check-cards.js) | checks each rule card against its SLA text |
| [status-build.js](../scripts/status-build.js) | builds the provider status record |
| [links-austender.js](../scripts/links-austender.js) | pulls Australian contract notices |
| [links-documents.js](../scripts/links-documents.js) | pulls the Australia Post list |
| [links-check.js](../scripts/links-check.js) | re-reads the page behind every company link |
| [register-miner.js](../scripts/register-miner.js) | registers or updates a miner on Telegraph (dry run unless `--send`) |
| [judge.mjs](../scripts/judge.mjs) | the judge's check, in one command |
| [unit-check.mjs](../scripts/unit-check.mjs) | one run of the public check log: asks every Part 2 miner one question at the registered address and appends status and time to `data/checks/log.jsonl` (run every ten minutes on the server) |
| [intent-places.mjs](../scripts/intent-places.mjs) | each miner's mean score over Telegraph's last twelve rounds and its place on its intent among the miners scored at least three times; equal means share a place |
| [answer-times.mjs](../scripts/answer-times.mjs) | asks every example question of every miner twice at the public address and prints each miner's median and slowest answer time |
| [round-scores.mjs](../scripts/round-scores.mjs) | reads Telegraph's own scoring rounds for every miner and prints the mean of the last rounds, how many reached 0.7, how many scored nothing, and the newest round with its rank |
| [independent-buyers.js](../scripts/independent-buyers.js) | who paid the miner, from public records |
| [model-bench.js](../scripts/model-bench.js) | the SLA decision test on any model |
| [resolve-eval.js](../scripts/resolve-eval.js) | scores `moneyowed resolve` on fixed messages |
| [pack-extension.js](../scripts/pack-extension.js) | packs the browser extension |

## Command line and agents

| File | What it does |
|---|---|
| [bin/moneyowed.js](../bin/moneyowed.js) | the `moneyowed` command ([reference](../README.md#command-reference)) |
| [bin/moneyowed-mcp.js](../bin/moneyowed-mcp.js) | the MCP server for Claude, Cursor and others |

## Web addresses

| Address | What it answers |
|---|---|
| `/`, `/check`, `/bill`, `/miners`, `/contract`, `/renewal`, `/record`, `/evidence`, `/pricing`, `/sample-invoice` | the pages of the site |
| `/api/check`, `/api/contract-check`, `/api/vendors` | the API behind the site, the command line and the MCP server |
| `/x402/check` | a check sold to an agent, paid per call |
| `/record.json`, `/record.csv`, `/purchases.json`, `/sales.json` | the year view, every answer bought, every check sold |
| `/health` | whether the service is well |
| `/miner/accuracy.json` | the newest daily accuracy run of miner 6198 |
| `/miner/sla` or `/sla-compliance`, `/miner/uptime` or `/server-uptime`, `/miner/api-health` or `/api-health`, `/miner/contract` or `/contract-obligations` | miner 6198 |
| `/miner/links` or `/supplier-links` | 7116 |
| `/miner/provider` or `/provider-record` | 7141 |
| `/miner/outages` or `/outage-history` | 7142 |
| `/miner/sla-terms` or `/sla-terms` | 7115 |
| `/miner/filings` or `/filings` | 7716 |
| `/miner/vendor` or `/vendor-check` | 7723 |
| `/miner/sanctions` or `/sanctions-check` | 7761 |
| `/miner/triage` or `/fix-first` | 7762 |
| `/miner/cve` | 7763 |
| `/miner/email-security` | 7764 |
| `/miner/registry` | 7765 |
| `/miner/dns` | 7770 |
| `/miner/certificate` | 7771 |
| `/miner/security-review` | 7775 |
| `/miner/ip-reputation` | 7776 |
| `/miner/link-check` | 7777 |
| `/miner/invoice-match` | 7778 |
| `/miner/payment-number` | 7780 |
| `/miner/currency` | 7973 |
| `/miner/wallet-balance` | 7974 |
| `/miner/delivery` | 7975 |
| `/miner/transfer-check` | 7976 |
| `/miner/financials` | 7977 |
| `/miner/payment-risk` | 7978 |
| `/miner/transaction` | 7979 |
| `/miner/network-fee`, `/miner/token-supply`, `/miner/lending-rate`, `/miner/economy` | the four miners of 1 January 2027, evening |
| `/miner/product-code`, `/miner/credit-figures`, `/miner/card-risk` | three more of the same evening |
| `/miner/travel-claim`, `/miner/return-window`, `/miner/ticket-refund` | travel claims, returns and ticket refunds |
| `/miner.yaml` and one `/miner-….yaml` for each Part 2 miner | the registered definitions ([list](part-2-miners.md#code-tests-and-definitions)) |

## Miner files

`miner/` holds one definition (`moneyowed-….yaml`) and one registration record (`registration-….json`) for each miner. Miner 6198 has [moneyowed-sla.yaml](../miner/moneyowed-sla.yaml) and [registration.json](../miner/registration.json), and [accuracy.json](../miner/accuracy.json) is the run of 21 Nov 2026 that put 17 hand-counted questions to it and to other miners.

## Tests

| File | What it tests |
|---|---|
| [accuracy](../test/accuracy.test.js) | the accuracy page |
| [action](../test/action.test.js) | the GitHub Action |
| [argus](../test/argus.test.js) | coin prices |
| [asklens](../test/asklens.test.js) | claim addresses and link checks |
| [base](../test/base.test.js) | payment on Base |
| [bill](../test/bill.test.js) | cloud bill exports |
| [byosla](../test/byosla.test.js) | a pasted SLA |
| [contractcases](../test/contractcases.test.js) | credit cases and minimum quantities |
| [contractfacts](../test/contractfacts.test.js) | schedules in contracts |
| [core](../test/core.test.js) | dates, intervals and vendor histories |
| [cve-mail](../test/cve-mail.test.js) | CVE and email miners |
| [dnscert](../test/dnscert.test.js) | DNS and certificate miners |
| [docs](../test/docs.test.js) | that these documents cover every file, miner and route, with no broken link |
| [engine](../test/engine.test.js) | the credit decision |
| [extension](../test/extension.test.js) | the browser extension |
| [filings](../test/filings.test.js) | SEC filings |
| [ipcheck](../test/ipcheck.test.js) | IP reputation |
| [invoicematch](../test/invoicematch.test.js) | the invoice match |
| [invoicecases](../test/invoicecases.test.js) | the special invoice questions |
| [invoicesums](../test/invoicesums.test.js) | deliveries and payments added up, a swap of digits named |
| [unitchecks](../test/unitchecks.test.js) | a run keeps status, time and whether an answer came; a 200 with no answer is not counted; the log keeps the newest runs; every miss is shown |
| [general](../test/general.test.js) | general questions answered only when the miner found nothing to check; filing deadlines; a question about an earlier day told from a dated event; payments with credit notes, a double posting, a late payment; freight in an order total, a budget, delivery in days; nines in words; severity by kind of flaw; evidence about an IP address; old TLS versions and a version banner in a server config; a package name its registry does not hold; supplier names with accented letters |
| [paycheck](../test/paycheck.test.js) | the payment number check |
| [chainold](../test/chainold.test.js) | old payments and balances whose records a node has dropped, fees from gas, stuck nonces, fraud facts sent beside the question |
| [ratesminers](../test/ratesminers.test.js) | the network fee, token supply, lending rate and economic figures miners |
| [ratesmore](../test/ratesmore.test.js) | sums on trade credit, supply and fees taken from the question, and rates that are not copied |
| [codesminers](../test/codesminers.test.js) | the product code, credit figures and card payment risk miners |
| [backminers](../test/backminers.test.js) | the travel claim, return window and ticket refund miners |
| [past](../test/past.test.js) | old blocks, old rates and figures over several years |
| [told2](../test/told2.test.js) | the readers in told2.js, and questions that must not set them off |
| [judged](../test/judged.test.js) | the readers in judged.js, company names written in full for EDGAR, several LEIs in one question, input that reaches a web request, an invoice listed twice, and questions that must not set them off |
| [casual](../test/casual.test.js) | the readers in casual.js and everyday.js, and questions that must not set them off |
| [mcpfinds](../test/mcpfinds.test.js) | faults found by asking each miner through the Telegraph MCP: the full host name, the number of attempts, an invoice against a ledger row |
| [figures](../test/figures.test.js) | uptime counts, payments, tax, discounts, ledgers, published suppliers, imitated addresses, delivery dates |
| [newminers](../test/newminers.test.js) | the seven payment miners: conversion, chain lookups, delivery windows, accounts and fraud signs |
| [links](../test/links.test.js) | supplier links |
| [linkcheck](../test/linkcheck.test.js) | the link check |
| [miner](../test/miner.test.js) | SLA questions |
| [networks](../test/networks.test.js) | payment networks and limits |
| [obligations](../test/obligations.test.js) | contract duties |
| [orderrecords](../test/orderrecords.test.js) | orders in the question |
| [perioddates](../test/perioddates.test.js) | dates and periods |
| [pocheck](../test/pocheck.test.js) | purchase orders |
| [poterms](../test/poterms.test.js) | payment terms, currency mismatch and split duties |
| [prepay](../test/prepay.test.js) | the check before buying |
| [probe](../test/probe.test.js) | live checks and refused addresses |
| [proof](../test/proof.test.js) | proof files |
| [provider](../test/provider.test.js) | the provider record |
| [provider-routes](../test/provider-routes.test.js) | its web routes |
| [quoted-extracts](../test/quoted-extracts.test.js) | records quoted in a question |
| [quotes](../test/quotes.test.js) | supplier quotes |
| [readiness](../test/readiness.test.js) | the readiness check |
| [registry](../test/registry.test.js) | company registers |
| [renewal](../test/renewal.test.js) | the renewal pack |
| [repin](../test/repin.test.js) | a changed SLA page |
| [resolve](../test/resolve.test.js) | customer messages |
| [sanctions](../test/sanctions.test.js) | sanctions lists |
| [secreview](../test/secreview.test.js) | security reviews |
| [sell](../test/sell.test.js) | selling over x402 |
| [server-post](../test/server-post.test.js) | the miners through the real web server |
| [sla-archive](../test/sla-archive.test.js) | archived SLA pages |
| [slacases](../test/slacases.test.js) | SLA cases |
| [slaterms](../test/slaterms.test.js) | SLA terms |
| [solana](../test/solana.test.js) | payment on Solana |
| [stamp](../test/stamp.test.js) | fingerprints on Solana |
| [statedcheck](../test/statedcheck.test.js) | readings in the question |
| [status-build](../test/status-build.test.js) | building the status record |
| [steady](../test/steady.test.js) | Steady's payment check |
| [telegraph](../test/telegraph.test.js) | reading bought answers |
| [triage](../test/triage.test.js) | which flaw first |
| [usdcbill](../test/usdcbill.test.js) | bills paid in USDC |
| [vendor](../test/vendor.test.js) | supplier checks |
| [vendorpacket](../test/vendorpacket.test.js) | vendor packets and legal name against trading name |
| [minerlist](../test/minerlist.test.js) | every miner on the /miners page has its yaml, its endpoint and its example questions |
| [told](../test/told.test.js) | everyday wording: ticket times, credits per hour, approvals, prices on two papers, checks at an interval, a rule with its reading, and names read on a second try |
| [worked](../test/worked.test.js) | answers worked out from the figures in a question, and questions that must not set them off |
| [venues](../test/venues.test.js) | measured services |
| [watch](../test/watch.test.js) | the monthly check |
