# The thirty-five Part 2 miners

When a company is hit by an outage or a cyber incident, an analyst needs these facts: who is tied to it, what its provider had published at that moment, how long that provider's incidents usually run, whether a service promise was missed, whether the company has told its regulator, whether a replacement supplier is who it says it is, whether a party is under sanctions, which vulnerability to fix first, how severe a flaw is, whether a supplier's email can be faked, what the official register says about a company, what a domain's DNS says now, whether a site's certificate is valid, whether the software in use has known flaws, whether an address in the logs is a known attacker, whether a link is a phishing trap, whether the supplier's invoice ties out, and whether a payment number is real. Then the money moves, and seventeen more follow: whether the payment request is a fraud, whether the supplier can stand, what the bill is in your currency, whether the wallet can pay, what the transaction did, whether the claimed transfer is the one on the chain, and whether the goods came in time. Each miner answers one of them.

All thirty-five are plain code over public records or the figures in the question, with no language model, so the same facts always get the same answer and every figure can be traced to its source. When the record cannot answer, the answer says so.

**Results in Telegraph's own scoring, over the last twelve scored rounds of each intent** (up to round 329, 1 January 2027). One round is one question to each miner, so the place over twelve rounds says more than any single round. A place counts the miners scored in at least three of those rounds; 1 is the top score:

| Miner | Place on its intent | Rounds scored | Mean score | Best round |
|---|---|---|---|---|
| 7763 CVE record | 1st of 36, level with 30 others | 12 | 1.00 | 1 in round 329, ranked 22nd of 53 |
| 7116 supplier links | 1st of 17 | 12 | 0.69 | 0.9998 in round 329, ranked 5th of 11 |
| 7141 provider record | 1st of 19 | 12 | 0.46 | 0.9955 in round 326, ranked 1st of 19 |
| 7716 SEC filings | 1st of 39 | 12 | 0.46 | 1 in round 319, ranked 1st of 35 |
| 7142 outage history | 1st of 17 | 12 | 0.36 | 0.9771 in round 323, ranked 2nd of 15 |
| 7764 email spoofing | 2nd of 42 | 12 | 0.60 | 0.9343 in round 324, ranked 2nd of 39 |
| 7115 SLA terms | 2nd of 26 | 12 | 0.35 | 0.996 in round 326, ranked 1st of 23 |
| 7777 link check | 4th of 28 | 12 | 0.40 | 0.9761 in round 321, ranked 1st of 26 |
| 7723 vendor check | 5th of 26 | 9 | 0.49 | 0.9995 in round 325, ranked 6th of 9 |
| 7762 fix first | 6th of 41 | 12 | 0.42 | 0.9998 in round 325, ranked 24th of 40 |
| 7775 security review | 8th of 32 | 10 | 0.55 | 0.9808 in round 323, ranked 2nd of 19 |
| 7778 invoice match | 9th of 21 | 12 | 0.24 | 0.9645 in round 328, ranked 2nd of 18 |
| 7780 payment number | 10th of 17 | 12 | 0.48 | 0.9996 in round 323, ranked 6th of 16 |
| 7761 sanctions | 13th of 48 | 12 | 0.44 | 0.6448 in round 318, ranked 2nd of 46 |
| 7765 company register | 17th of 42 | 12 | 0.42 | 0.5944 in round 329, ranked 9th of 37 |
| 7770 DNS | 21st of 45 | 12 | 0.60 | 0.9943 in round 326, ranked 4th of 14 |
| 7771 certificates | 33rd of 42, level with 1 other | 12 | 0.92 | 1 in round 329, ranked 19th of 51 |

Supplier links, the provider record, the outage history and SEC filings are each first on their intent, and the CVE record is first too, level with others at a full score; two are second, and nine of the seventeen are in the first five. Read 2027-01-01 20:36 UTC with `node scripts/intent-places.mjs 12`; the figures are in [intent-places-1jan.json](../evidence/telegraph/intent-places-1jan.json). Each round's question is replayed against the live answer afterwards, and a fault found that way is fixed and tested the same day: the vendor check went from 0 to 0.9946 in round 320 that way.

Scores for every round are public: `https://devnode.telegraphprotocol.com/scores?miner=<slug>&intent=<intent>&limit=100`.

| Miner | Answers | Telegraph intent | Endpoint | Registration |
|---|---|---|---|---|
| 7116 `moneyowed-supplier-links` | who depends on whom | `PURCHASE_ORDER_VERIFY_GENERAL` | `/miner/links` | [yaml](../miner/moneyowed-supplier-links.yaml), [record](../miner/registration-links.json) |
| 7141 `moneyowed-provider-record` | what a provider had published at a given time | `SERVER_UPTIME_MONITOR_GENERAL` | `/miner/provider` | [yaml](../miner/moneyowed-provider-record.yaml), [record](../miner/registration-provider-record.json) |
| 7142 `moneyowed-outage-history` | how long its past incidents lasted | `API_HEALTH_CHECK_GENERAL` | `/miner/outages` | [yaml](../miner/moneyowed-outage-history.yaml), [record](../miner/registration-outage-history.json) |
| 7115 `moneyowed-sla-terms` | whether an SLA was met, from the figures in the question | `SLA_COMPLIANCE_GENERAL` | `/miner/sla-terms` | [yaml](../miner/moneyowed-sla-terms.yaml), [record](../miner/registration-terms.json) |
| 7716 `moneyowed-filing-record` | whether a company has filed it with the SEC, when it was accepted, and the figures it reported | `REGULATORY_FILING_MONITOR_GENERAL` | `/miner/filings` | [yaml](../miner/moneyowed-filing-record.yaml), [record](../miner/registration-filing-record.json) |
| 7723 `moneyowed-vendor-check` | whether a supplier is who it says it is: tax number, registration, bank account, sanctions | `VENDOR_VERIFY_GENERAL` | `/miner/vendor` | [yaml](../miner/moneyowed-vendor-check.yaml), [record](../miner/registration-vendor-check.json) |
| 7761 `moneyowed-sanctions-check` | whether a person, company, ship or wallet is on the US, EU, UN or UK sanctions lists | `SANCTIONS_SCREENING_MATCH_GENERAL` | `/miner/sanctions` | [yaml](../miner/moneyowed-sanctions-check.yaml), [record](../miner/registration-sanctions-check.json) |
| 7762 `moneyowed-fix-first` | which vulnerability to fix first, and why | `VULNERABILITY_TRIAGE_GENERAL` | `/miner/triage` | [yaml](../miner/moneyowed-fix-first.yaml), [record](../miner/registration-fix-first.json) |
| 7763 `moneyowed-cve-record` | how severe a CVE is, and which versions it affects | `CVE_LOOKUP_CVSS` | `/miner/cve` | [yaml](../miner/moneyowed-cve-record.yaml), [record](../miner/registration-cve-record.json) |
| 7764 `moneyowed-email-spoof-check` | whether a domain's email can be faked, and what the headers show | `EMAIL_SECURITY_GENERAL` | `/miner/email-security` | [yaml](../miner/moneyowed-email-spoof-check.yaml), [record](../miner/registration-email-spoof-check.json) |
| 7765 `moneyowed-company-register` | the official register record of a company | `CORPORATE_REGISTRY_LOOKUP_GENERAL` | `/miner/registry` | [yaml](../miner/moneyowed-company-register.yaml), [record](../miner/registration-company-register.json) |
| 7770 `moneyowed-dns-record` | what a domain's DNS says now | `DNS_RECORD_LOOKUP_GENERAL` | `/miner/dns` | [yaml](../miner/moneyowed-dns-record.yaml), [record](../miner/registration-dns-record.json) |
| 7771 `moneyowed-certificate-check` | whether a site's certificate is valid and trusted | `SSL_VERIFICATION_CERT` | `/miner/certificate` | [yaml](../miner/moneyowed-certificate-check.yaml), [record](../miner/registration-certificate-check.json) |
| 7775 `moneyowed-security-review` | whether the software in use has known flaws, leaked keys or unsafe settings | `SECURITY_REVIEW_GENERAL` | `/miner/security-review` | [yaml](../miner/moneyowed-security-review.yaml), [record](../miner/registration-security-review.json) |
| 7776 `moneyowed-ip-reputation` | whether an IP address is known for attacks | `THREAT_IP_REPUTATION_GENERAL` | `/miner/ip-reputation` | [yaml](../miner/moneyowed-ip-reputation.yaml), [record](../miner/registration-ip-reputation.json) |
| 7777 `moneyowed-link-check` | whether a link is listed for phishing or malware | `URL_SAFE_GENERAL` | `/miner/link-check` | [yaml](../miner/moneyowed-link-check.yaml), [record](../miner/registration-link-check.json) |
| 7778 `moneyowed-invoice-match` | whether an invoice ties out with its order, receipt, ledger or payment | `INVOICE_LEDGER_RECONCILE_GENERAL` | `/miner/invoice-match` | [yaml](../miner/moneyowed-invoice-match.yaml), [record](../miner/registration-invoice-match.json) |
| 7780 `moneyowed-payment-number` | whether a card prefix, routing number, IBAN or SWIFT code is valid, and whose it is | `PAYMENT_METHOD_VERIFY_GENERAL` | `/miner/payment-number` | [yaml](../miner/moneyowed-payment-number.yaml), [record](../miner/registration-payment-number.json) |
| 7973 `moneyowed-currency-conversion` | what an amount is in another currency, now or on a past day | `CURRENCY_EXCHANGE_CONVERT` | `/miner/currency` | [yaml](../miner/moneyowed-currency-conversion.yaml), [record](../miner/registration-currency-conversion.json) |
| 7974 `moneyowed-wallet-balance` | what a wallet holds and whether it covers an amount | `WALLET_BALANCE_CHECK_GENERAL` | `/miner/wallet-balance` | [yaml](../miner/moneyowed-wallet-balance.yaml), [record](../miner/registration-wallet-balance.json) |
| 7975 `moneyowed-delivery-window` | when a delivery is due and whether it was late | `DELIVERY_WINDOW_VERIFY_GENERAL` | `/miner/delivery` | [yaml](../miner/moneyowed-delivery-window.yaml), [record](../miner/registration-delivery-window.json) |
| 7976 `moneyowed-transfer-check` | whether a claimed crypto payment matches the chain | `CRYPTO_TRANSFER_VERIFY_GENERAL` | `/miner/transfer-check` | [yaml](../miner/moneyowed-transfer-check.yaml), [record](../miner/registration-transfer-check.json) |
| 7977 `moneyowed-company-financials` | a company's filed figures and ratios, or a crypto asset's market cap | `FINANCIAL_DATA_GENERAL` | `/miner/financials` | [yaml](../miner/moneyowed-company-financials.yaml), [record](../miner/registration-company-financials.json) |
| 7978 `moneyowed-payment-risk` | how likely a payment request is a fraud | `FRAUD_RISK_GENERAL` | `/miner/payment-risk` | [yaml](../miner/moneyowed-payment-risk.yaml), [record](../miner/registration-payment-risk.json) |
| 7979 `moneyowed-transaction-lookup` | what one blockchain transaction did | `ONCHAIN_TX_LOOKUP_GENERAL` | `/miner/transaction` | [yaml](../miner/moneyowed-transaction-lookup.yaml), [record](../miner/registration-transaction-lookup.json) |
| 7982 `moneyowed-network-fee` | what a blockchain payment costs to send now, and on which network it is cheapest | `GAS_PRICE_GENERAL` | `/miner/network-fee` | [yaml](../miner/moneyowed-network-fee.yaml), [record](../miner/registration-network-fee.json) |
| 7983 `moneyowed-token-supply` | how many of a token exist, by its own contract, and whether a stated supply is right | `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` | `/miner/token-supply` | [yaml](../miner/moneyowed-token-supply.yaml), [record](../miner/registration-token-supply.json) |
| 7984 `moneyowed-lending-rate` | what interest a late invoice owes by law, what credit costs, and the published rates | `LOAN_INTEREST_RATE_QUOTE_GENERAL` | `/miner/lending-rate` | [yaml](../miner/moneyowed-lending-rate.yaml), [record](../miner/registration-lending-rate.json) |
| 7985 `moneyowed-economic-figures` | a country's inflation, jobs, output and policy rate, and what an index clause does to a price | `MACRO_ECONOMIC_INDICATOR_GENERAL` | `/miner/economy` | [yaml](../miner/moneyowed-economic-figures.yaml), [record](../miner/registration-economic-figures.json) |
| 7986 `moneyowed-product-code` | whether a product number is real, and what is listed under it | `PRODUCT_AUTHENTICITY_GENERAL` | `/miner/product-code` | [yaml](../miner/moneyowed-product-code.yaml), [record](../miner/registration-product-code.json) |
| 7987 `moneyowed-credit-figures` | whether a credit score is possible and good, and what debt-to-income and credit use come to | `CREDIT_SCORE_VERIFY_GENERAL` | `/miner/credit-figures` | [yaml](../miner/moneyowed-credit-figures.yaml), [record](../miner/registration-credit-figures.json) |
| 7988 `moneyowed-card-risk` | how risky a card payment is to accept, and whether a chargeback rate is too high | `TRANSACTION_RISK_GENERAL` | `/miner/card-risk` | [yaml](../miner/moneyowed-card-risk.yaml), [record](../miner/registration-card-risk.json) |
| 7989 `moneyowed-travel-claim` | whether an airport or city line is disrupted now, and what an airline owes for a late or cancelled flight | `TRAVEL_DISRUPTION_GENERAL` | `/miner/travel-claim` | [yaml](../miner/moneyowed-travel-claim.yaml), [record](../miner/registration-travel-claim.json) |
| 7990 `moneyowed-return-window` | whether a purchase can still be returned, by which day, and what comes back | `RETURN_POLICY_VERIFY_GENERAL` | `/miner/return-window` | [yaml](../miner/moneyowed-return-window.yaml), [record](../miner/registration-return-window.json) |
| 7991 `moneyowed-ticket-refund` | what a ticket gives back when cancelled, and what a change costs | `FARE_RULE_VERIFY_GENERAL` | `/miner/ticket-refund` | [yaml](../miner/moneyowed-ticket-refund.yaml), [record](../miner/registration-ticket-refund.json) |

Each registration record gives the transaction on Ethereum Sepolia and the sha256 of the registered yaml. [Entry tests](#entry-tests) lists which have passed.

Every endpoint takes a plain-English `question`, by GET or POST, and needs no key or wallet when called directly. The same endpoints can be asked from a page: **https://moneyowed.vercel.app/miners**. In the examples, `B=https://moneyowed.vercel.app/miner`.

A POST may carry JSON or a form body. A request with no question gets HTTP 400 and `{"error": {"code": "MISSING_QUESTION", "message": ...}}`, the shape each definition file declares. The miners that fetch an address on request (uptime, API health, certificate, security review, link check) refuse private, internal and reserved addresses such as `10.0.0.5` or `192.168.0.1` and say so, so they cannot be pointed at a network behind the server. IPv4 and IPv6 addresses are both checked.

## Has the company told its regulator?

US-listed companies must report a cyber incident they judge material on Form 8-K, item 1.05. `/miner/filings` finds it, for one company or for every filer, and answers any other filing question the same way.

```bash
B=https://moneyowed.vercel.app/miner
curl -sG $B/filings --data-urlencode "question=Has UnitedHealth Group disclosed a cybersecurity incident to the SEC since January 1, 2024?"
curl -sG $B/filings --data-urlencode "question=Which companies disclosed a material cybersecurity incident in the last 60 days?"
curl -sG $B/filings --data-urlencode "question=Has Tesla filed its latest 10-Q, when was it accepted, and what did it disclose about margins?"
```

- Read live from the SEC's open data for each question; the code is [src/filings.js](../src/filings.js), its tests [test/filings.test.js](../test/filings.test.js).
- Figures come from the tagged data of that one filing, beside the same period a year earlier. A figure that is not tagged is named as missing.
- "No" means EDGAR lists no such filing at the time shown, and the latest one that is listed is given. "The year to" a date means the twelve months before it. "Since" a month starts on its first day. If the SEC does not answer, the reply is an error, never a "no".
- **"Is this company up to date with its reports?"** is judged on its newest 10-K or 10-Q, whichever is later, against the date the next one is due. The answer is `CURRENT` or `BEHIND`, with the accession number and, when asked for, the CIK.
- An incident reported under item 8.01 instead of 1.05 is not counted, and the answer says so. The text of a filing is not read; the link is given.
- A filing with another regulator (ASX, Companies House and others) is outside this record, and the answer says so.
- A window can be written as two dates ("2026-12-01 to 2026-12-15") or as "around" a date, which is read as seven days either side. A ticker in front of the name ("CB (Chubb Ltd)") is read as the ticker. For an 8-K the answer gives the date of the report beside the filing date, and for an annual or quarterly report the days between the period's end and the filing.

## Is this party under sanctions?

Before a ransom, a refund or a new supplier is paid, the name has to be screened. `/miner/sanctions` checks it against four official lists, each read from its own publisher: US OFAC (SDN and non-SDN, reported apart), the EU consolidated list, the UN Security Council list and the UK Sanctions List.

```bash
curl -sG $B/sanctions --data-urlencode "question=Is Huawei on the OFAC SDN list?" --data-urlencode "name=Huawei Technologies Co., Ltd."
curl -sG $B/sanctions --data-urlencode "question=Screen Sergei Lavrov, DOB 5 May 1991, Latvia"
curl -sG $B/sanctions --data-urlencode "question=Is wallet 0x098B716B8Aaf21512996dC57EB0615e2383E2f96 sanctioned?"
```

- The lists are read twice a day by [src/sanctionsbuild.js](../src/sanctionsbuild.js). A file that arrives much shorter than the last one is refused and the last full copy is kept; every answer gives the date read.
- Names are compared across word order, spelling, transliteration, Cyrillic and listed aliases ([src/sanctions.js](../src/sanctions.js), tests in [test/sanctions.test.js](../test/sanctions.test.js)). Wallets, IMO ship numbers and document numbers must be identical.
- A birth date or country in the question is held against the entry. The same name with another birth date is a likely false positive, with the reason.
- **A question that names a list entry** ("is Thibault Yilmaz, born 21-09-1986, the person under UK entry AQD0120?") gets that entry read and compared: the code, the authority that publishes the list, the regime, the listed name and birth date, then yes, no or not settled with the two differences that decide it.
- **The same names in another order with the same birth date** ("the list has 'laurent pierre', our client is 'pierre laurent'") is treated as a likely true match to hold and escalate, since lists print the family name first. The answer also says whether the lists read today hold such an entry.
- When the question gives the shares of blocked owners, they are added up under the US 50 percent rule. Owners are not looked up.
- A name match is for review, not proof of identity. PEP lists, adverse media and other countries' lists are not covered.

## Which vulnerability do we fix first?

`/miner/triage` puts CVEs or findings in the order to fix them, with the reason for each place.

```bash
curl -sG $B/triage --data-urlencode "question=CVE-2024-3094 on an internal build server and CVE-2023-34362 on an internet-facing file transfer host: what do we patch first?"
curl -sG $B/triage --data-urlencode "question=We can only patch two this week: Log4Shell, Heartbleed, Spring4Shell, PrintNightmare. Which two?"
```

- CVSS is the NVD primary score. When NVD has none, or does not answer, the vendor's or the CVE record's score is given and named as such.
- Known exploitation and ransomware use come from the CISA KEV catalogue, the chance of exploitation from FIRST EPSS.
- One fixed rule, in [src/triage.js](../src/triage.js) (tests in [test/triage.test.js](../test/triage.test.js)): known exploitation weighs most, then exposure, asset value, EPSS and CVSS. An order by CVSS or EPSS alone is given when asked for.
- **Findings described in ordinary sentences**, with no CVE number, are ranked on their own facts. A closing sentence such as "the shop flaw is being exploited" is read as being about the shop.
- **A CVSS vector is turned into its score** by the published CVSS 3.1 formula, and the answer says that the score was worked out.
- **CVSS multiplied by EPSS**, when that is the order asked for, is worked out for each finding and shown.
- CVE numbers sent beside a question that describes other findings are named and left out, so they never displace the findings asked about.
- Where a system sits (internet-facing, internal, not in use) is taken from the question. When it is not stated, the answer says that it would change the order.
- A scan report that names a package and version but no CVE number is looked up in OSV: the flaws of the kind it describes are ranked, or the answer says that none is listed.
- A CVE with no record is named and never scored. The miner does not scan systems.

## How severe is this flaw, and do we run it?

```bash
curl -sG $B/cve --data-urlencode "question=We run Log4j 2.14.1. Are we exposed to Log4Shell?"
curl -sG $B/cve --data-urlencode "question=Vendor says CVE-2023-4966 is 9.4, is that the NVD score?"
```

- The score is NVD's primary one. When NVD has none, the vendor's is given and named as such; when nobody has scored it, the answer says so.
- Affected and fixed versions come from the CVE record. A version in the question is held against them; when the ranges do not settle it, the answer says that instead of "not affected".
- The code is [src/cve.js](../src/cve.js), its tests [test/cve-mail.test.js](../test/cve-mail.test.js).

## Can this supplier's email be faked?

A message with new bank details is how invoice fraud starts. `/miner/email-security` reads the sender's domain and the headers.

```bash
curl -sG $B/email-security --data-urlencode "question=Can someone spoof email from paypal.com?"
curl -sG $B/email-security --data-urlencode "question=Genuine? From: billing@stripe.com Reply-To: billing@stripe-payments.co Authentication-Results: spf=pass smtp.mailfrom=bounce@mailer.ru; dmarc=fail"
```

- A saved DNS reply in the question is read as it stands, for the moment it was captured. No new lookup is made.
- DMARC, SPF (with its count of DNS lookups, ten at most), DKIM and MX are read from public DNS for each question. Every problem comes with its fix.
- DKIM selectors cannot be listed from outside: twenty common ones, or the one named in the question, are tried, and the answer says so.
- An SPF or DKIM pass that belongs to another domain is reported as proving nothing about the sender.
- A message described in words is judged by its signs: a lookalike or wrong sender domain, replies sent elsewhere, a file that can run code, a link to a bare IP address, a change of bank details, pressure to act. Each sign is listed, and so is what an SPF or DKIM pass does not prove.
- **A display name that claims a government body** (for example Federal Student Aid) is held against the domains that body really writes from. A different address is `HIGH RISK of phishing`, with the right domains named.
- It does not open attachments or follow links. The code is [src/mailsec.js](../src/mailsec.js).

## What does the official register say?

A claim, a contract or a purchase order needs the exact legal company behind it. `/miner/registry` reads the record from the country's own register.

```bash
curl -sG $B/registry --data-urlencode "question=What is the status and registered address of UK company number 00445790?"
curl -sG $B/registry --data-urlencode "question=Look up Equinor ASA in Norway: status, number and directors"
curl -sG $B/registry --data-urlencode "question=Does company number 09740322 belong to Acme Widgets Ltd?"
```

- A company with its address in one country and its law in another (Ferrari N.V.: Italy and the Netherlands) is found by either.
- National registers: United Kingdom, Ireland, Norway, France, Finland, the Czech Republic, Slovakia, Poland, Estonia, Latvia, Switzerland, Singapore, Canada (federal) and Brazil. US states: New York, Texas, Colorado, Connecticut and Oregon. Every other country is read from the LEI register (GLEIF), which holds only companies that have an LEI.
- The UK register is the free monthly file of Companies House, loaded by [src/ukregister.py](../src/ukregister.py). Its public page is read for directors, owners and dissolved companies.
- For Norway the answer also gives the legal form code and the municipality with its number.
- "Tesla, Inc." is not "Tesla Holdings, LLC": the legal ending and words such as Holdings must agree. Several companies with one name are listed and none is picked.
- A lapsed LEI entry alone does not show that a company is active, and the answer says so.
- The code is [src/registry.js](../src/registry.js), its tests [test/registry.test.js](../test/registry.test.js).

## Is the outage a DNS or a certificate fault?

```bash
curl -sG $B/dns --data-urlencode "question=Does www.github.com resolve to 1.2.3.4?"
curl -sG $B/certificate --data-urlencode "question=Is revoked.badssl.com certificate valid?"
```

- **DNS** is read live from Google Public DNS and Cloudflare. When they differ, both answers are shown: a large site often gives different addresses, while a differing TXT or NS record may be a change still spreading.
- `NXDOMAIN` (no such name), an empty answer (the name exists without that record) and `SERVFAIL` are kept apart. On `SERVFAIL` the lookup is repeated without validation, which shows whether DNSSEC is the cause.
- **A certificate** is read by opening a TLS connection to the host. It is valid only when its dates, name and chain hold and its issuer's revocation list does not name it. A revoked certificate can pass the first three.
- When the revocation list cannot be read, the answer says so. When the server does not answer, `certificate_valid` is null, not false.
- Records, dates, wildcard names and error texts written in the question are judged as given, with no lookup.
- Limits: one location, and private addresses are refused. A certificate that covers revocation only by OCSP is reported as not read.

Code: [src/dnscert.js](../src/dnscert.js). Tests: [test/dnscert.test.js](../test/dnscert.test.js).

## Is the software they run safe?

```bash
curl -sG $B/security-review --data-urlencode "question=Scan these dependencies for known CVEs: lodash 4.17.15, express 4.16.0"
```

- **Packages** with a version are looked up live in [OSV](https://osv.dev), the open vulnerability database: npm, PyPI, Maven, Go, RubyGems, crates.io, Packagist and NuGet. One flaw listed under several ids counts once. For a range such as `^0.21.0` the lowest allowed version is checked, and the answer says so.
- **"Is this alert valid?"** for one advisory and one package version gets a yes or no first, with the version that fixes it.
- A verdict rule stated in the question (for example "5 or more = Insecure") is followed as written, with the id of every advisory.
- **A public GitHub repository** is read from its `package.json`, `requirements.txt`, `go.mod` or `pom.xml`: direct dependencies only, up to 40.
- Forms that are right (a constant-time comparison, SQL values passed apart from the text, a safe YAML loader) are named as right.
- A version published with harmful code in it is to be removed, not updated, and the answer says that.
- **Code and settings** in the question are held against fixed rules, each with its CWE number and a fix. A key that is found is never repeated in the answer.
- **Faults described in words** are recognised without any code: a CORS reply that sends back any caller's Origin with credentials, a CSRF check that relies on the content type, private records in public storage, file names that can be counted up, and a server that fetches any address a user gives it (SSRF). The safe forms, such as an Origin checked against an allowlist, are not flagged.
- **A site** gets one ordinary request, and the protective headers it did not send are listed.
- **More fixed rules for code**: an XML parser left on its default settings (XXE) in Java, PHP, .NET and Python, with nothing reported once DOCTYPE is switched off; a page template built from input; a redirect to an address taken from the request; request fields placed straight into a database query object. **In words**: session tokens kept in browser storage (high when the app also renders HTML from users), a login with no limit on attempts, and uploads stored where the server runs them.
- **"The scanner flags this package for this advisory: true positive?"** The advisory is read by its number and its affected range held against the pinned version. The release that carries the fix, or a later one, is `FALSE POSITIVE` with the range quoted; an advisory that belongs to another package is named as such; an affected version is `YES, THE ALERT IS VALID` with the fixed release.
- Verdicts: `fail` (something critical or high), `warn`, `pass`, `no_finding` (no rule matched, which does not show that code is safe) and `not_reviewed`.
- Scope: the package check covers the eight systems above, not server software such as nginx, and the fixed rules do not replace a full audit.

Code: [src/secreview.js](../src/secreview.js). Tests: [test/secreview.test.js](../test/secreview.test.js).

## Is this address a known attacker?

```bash
curl -sG $B/ip-reputation --data-urlencode "question=Is 185.220.101.1 malicious?"
```

| List | What it says | Weight |
|---|---|---|
| abuse.ch Feodo Tracker | a botnet's control server | 100, or 80 when offline |
| Emerging Threats | a machine that was taken over | 80 |
| blocklist.de | reported for attacks in the last 48 hours | 72 |
| CINS Army | attacks and scans seen by its sensors | 65 |
| Tor Project | a Tor exit, shared by many people | 45 |

- The score is the heaviest list plus 6 for each further one, at most 100. From 65 the risk is `high`, from 40 `medium`.
- Each list is fetched from its publisher and kept for 1 to 12 hours. One that cannot be read is named in the answer.
- `malicious` is `true` when an address is listed for attacks, `false` when every list was read and none carries it, and null when a list could not be read or the only listing is a shared Tor exit. `false` is not proof that an address is safe, and the answer says so.
- A list named in the question is answered first. Spamhaus lists are not read, and an answer that is asked about one says so first; a Spamhaus reply code such as 127.0.0.2 is explained. A past date gets today's lists, and the answer says that; for Feodo Tracker it also gives the latest date found in the list.
- Counts in the question (failed logins, abuse reports) raise the risk, and are marked as the asker's own.
- The network and its owner come from [IPtoASN](https://iptoasn.com), a public-domain table kept here ([src/ipowner.js](../src/ipowner.js)), so the address asked about is not sent to anyone for it. For a listed address the answer links the registry record that holds the abuse contact. A question about a whole network (AS number) gets its name and no verdict: the lists hold single addresses. A domain is followed to its present addresses.

Code: [src/ipcheck.js](../src/ipcheck.js). Tests: [test/ipcheck.test.js](../test/ipcheck.test.js).

## Is this supplier who it says it is?

After an incident, a new supplier or a changed bank account is where payment fraud gets in. `/miner/vendor` checks each point against the source that holds it.

```bash
curl -sG $B/vendor --data-urlencode "question=Verify supplier Google Ireland Limited, VAT IE6388047V, before we pay them."
curl -sG $B/vendor --data-urlencode "question=Check vendor Contoso Ireland Ltd with VAT number IE6388047V."
curl -sG $B/vendor --data-urlencode "question=Vet Microsoft Corporation (EIN 91-1144442): tax ID, registration, sanctions."
```

| Check | Source | What it cannot settle |
|---|---|---|
| Tax number | EU VIES; Australian ABN and ACN through the LEI register and federal contract notices; US EIN through the company's SEC record; UK VAT by check digits | some EU countries hide the holder's name; the IRS publishes no lookup for unlisted companies; a UK number is not looked up at HMRC |
| Registration | the global LEI register (GLEIF), the SEC record for a US-listed company, and for 13 countries the company's own national register (the one 7765 reads), by the company number inside the VAT number where there is one | outside those countries many real companies have no LEI, so "not found" proves nothing |
| Bank account | IBAN check digits, and whether the stated holder is the vendor | who owns an account is not public: the bank must confirm it |
| Sanctions | US OFAC SDN list and UN Security Council list, names and listed aliases, read daily | spelling variants, owners, and the EU and UK lists |
| Certificates | none open | always reported as needing the certificate |

- Each point ends as passed, failed or not checked, with the reason. "Not checked" is never shown as clear.
- The second example fails: the number is valid but belongs to another company.
- **A payee that is not the company on the contract** is stopped: a named account holder that differs fails the bank check, and a mismatch described in words is `HIGH RISK: do not pay`, with the steps to take before any payment. An account in an offshore centre is pointed out as a further sign.
- A bare name, or a name several companies share, never counts as confirmation.
- **A vendor packet written out in the question** (tax number, bank confirmation, registry extract, certificate, sanctions screening) is judged on that evidence ([src/vendorpacket.js](../src/vendorpacket.js)): one combined `PASS` or `FAIL`, the failing check named, and each of the five checks marked passed, failed or not evidenced. A tax number whose form is wrong for its country is listed to confirm before paying. No register is read for a packet, and the answer says so. **Legal name against trading name** (razão social and nome fantasia, and the like) is answered directly.
- The code is [src/vendor.js](../src/vendor.js), its tests [test/vendor.test.js](../test/vendor.test.js). The service's own log keeps no vendor name, tax number or account.

## Is this link a trap?

An invoice or a "security notice" after an incident often carries a link to a copied sign-in page. `/miner/link-check` looks the link up without opening it.

```bash
curl -sG $B/link-check --data-urlencode "question=Is https://paypal.com.secure-login-verify.top/account safe?"
curl -sG $B/link-check --data-urlencode "question=Is github.com on Quad9's block list?"
```

- **Lists:** PhishTank (single pages), CERT Polska, Phishing.Database and MetaMask (whole names).
- **DNS services:** Cloudflare's security resolver and Quad9 refuse names known for malware or phishing. Quad9 is compared with its own unfiltered resolver, so a name that simply does not exist is not read as blocked.
- `malicious` means that a source flags the link; `detections` counts them. `suspicious` means that no source flags it, but the address speaks against it: a borrowed brand, text before an `@`, a bare IP address, a name registered in the last month, or other listed pages on the same host.
- On hosts that many people share (Google Sites, GitHub, free hosting) only the exact page or customer name counts.
- A short link is followed to its destination, one step at a time, by asking the shortening service. The destination is then checked, not opened.
- A bare IP address is also held against the lists of 7776.
- **Evidence supplied in the question** ("do not replace the supplied evidence with a live scan", followed by the search result for each name) is answered from that evidence alone: which name has an entry, its record number and dates, whether it was still active when the copy was saved, and which name has none. No list is read for it, and the answer says so.
- **"Answer safe true or false with a reason"** gets `SAFE: TRUE` or `SAFE: FALSE` followed by the reason. **"Should I type my login details there?"** gets a plain no when the name imitates a company or is flagged. About 110 company names are known, banks included.
- Limits: a new phishing page is on no list for its first hours, and the answer says so. Google Safe Browsing, VirusTotal, URLhaus, OpenPhish, Spamhaus DBL and SURBL are not read, because they need an account, a key or a paid licence; when a question names one, the answer says it was not read.

Code: [src/linkcheck.js](../src/linkcheck.js). Tests: [test/linkcheck.test.js](../test/linkcheck.test.js).

## Does the invoice tie out?

Before a supplier is paid, or a credit is claimed, the figures have to agree. `/miner/invoice-match` compares the invoice with the purchase order, goods receipt, ledger entry, supplier statement or payment given in the question.

```bash
curl -sG $B/invoice-match --data-urlencode 'question=Invoice: 100 units at $12.50. PO: 100 units at $12.00. Receipt: 95 units. Do they match?'
curl -sG $B/invoice-match --data-urlencode 'question=Invoices INV-101 $500, INV-102 $750. Ledger: INV-101 $500, INV-102 $570. Reconcile.'
```

- **Its own arithmetic first:** quantity times price, lines against subtotal, tax at the stated rate, and the total.
- **Then the other documents:** quantity billed against ordered and received (less what was refused), unit price against the order, and totals.
- **Lists** of entries are matched by number: missing on one side, a different amount, there twice.
- A difference that equals a stated tax, freight, fee, credit note or early-payment discount is named as that. A difference with the same digits in another order is marked as a probable typing slip.
- `discrepancy` is the amount in question. The answer also gives the amount that the order and receipt support.
- A stated tolerance is used, and named. Two currencies are compared only when the question gives the rate.
- Figures can be given in words, as a table or as JSON.
- **A second invoice for goods already billed** is a duplicate, even when its lines equal the order.
- **Cases and pieces** are brought to pieces before price and quantity are compared, so a case price charged for each piece is found. Dates out of order are pointed out.
- **A payment in the wrong currency** is valued at the stated rate, with the amount still owed.
- **A transfer between budget lines** is added up on both sides, and its offset checked.
- **"Can this be paid automatically?"** is answered no while the currency, tax number, order or another needed detail is missing.
- **Several invoices against several receipts** are tied out one by one, and the invoice that does not tie is named. **Several deliveries** on one order are added up before the invoice is compared. **An order in one currency and an invoice in another** is not a match, with the gap in figures when a rate is given. **An invoice row against a ledger row** is compared field by field. Freight that the order rules out counts as a mismatch, and every answer shows its figures.
- Limits: the documents are private, so they are never looked up. When figures are missing, the answer says which to send.

Code: [src/invoicematch.js](../src/invoicematch.js) and [src/invoicecases.js](../src/invoicecases.js). Tests: [test/invoicematch.test.js](../test/invoicematch.test.js) and [test/invoicecases.test.js](../test/invoicecases.test.js).

## Is this payment number real?

After a breach, or when a supplier sends new bank details, the number itself is the first thing to check. `/miner/payment-number` reads card prefixes (BIN), US routing numbers, IBANs and SWIFT codes, several in one question.

```bash
curl -sG $B/payment-number --data-urlencode 'question=Is BIN 411111 a valid Visa, and is 021000021 an active ACH routing number?'
curl -sG $B/payment-number --data-urlencode 'question=Verify IBAN DE89 3704 0044 0532 0130 00 is held at Commerzbank'
```

| Number | Checked by rule | Bank named from |
|---|---|---|
| Card prefix | the ranges of the international networks | an [open card list](https://github.com/venelinkochev/bin-list-data) (CC BY 4.0, February 2025) |
| Whole card number | range, length and the Luhn digit | the same, by its first digits |
| US routing number | 9 digits, the 3-7-1 check digit, the Federal Reserve district | not named: the answer points to the Federal Reserve's own search at [frbservices.org](https://www.frbservices.org) |
| IBAN | the length for its country and the mod 97 check digits | [OpenIBAN](https://openiban.com): Germany, the Netherlands, Austria, Belgium, Switzerland, Liechtenstein, Luxembourg |
| SWIFT code | its form and country; test codes are named | [GLEIF](https://www.gleif.org) |

- **A bank named in the question** is held against the list. When they differ the answer says so, and that names change after mergers.
- **Privacy:** a full card number or IBAN is masked in the answer. For an IBAN only the bank's code is looked up; the account part is replaced by zeros before the request.
- **Valid is not active.** Check digits show that a number was typed correctly. Whether an account is open, funded or held by the person named only its bank can show, and the answer says so.
- The age of each list is given beside the bank it names. A published test card prefix is pointed out.
- Limits: UK sort codes, Australian BSB numbers and payment tokens are not covered, and the answer says where to check them.

Code: [src/paycheck.js](../src/paycheck.js), lists built by [src/paybuild.js](../src/paybuild.js). Tests: [test/paycheck.test.js](../test/paycheck.test.js).

## One incident, step by step

Take the Woolworths cyber incidents of December 2026.

```bash
B=https://moneyowed.vercel.app/miner
# 1. Who is tied to Woolworths, and what have they said it cost them?
curl -sG $B/links --data-urlencode "question=Who is exposed to the Woolworths cyber attack?"
# 2. What had a provider published by a given moment, using nothing written later?
curl -sG $B/provider --data-urlencode "question=Was Yotpo reporting an incident?" --data-urlencode "as_of=2026-12-20 01:30 UTC"
# 3. How long do that provider's incidents last?
curl -sG $B/outages --data-urlencode "provider=Yotpo"
# 4. Was a promise missed?
curl -sG $B/sla-terms --data-urlencode "question=SLA: 99.9% uptime over a 30-day month. It was down 50 minutes. Met?"
```

What to look for:
1. The named suppliers, with the figure Inghams gave for its own loss: AUD 10 million to AUD 20 million.
2. `no_incident_published`, with the dates the record covers. It never says the service was up.
3. The number of closed incidents, the median and the longest.
4. `SLA NOT MET`: 99.8843% against 99.9%.

Yotpo is used in steps 2 and 3 because its status record is held. Nothing here says it is connected to the Woolworths incidents.

## Through the Telegraph MCP

The same questions, asked and paid for from an AI agent. On 26 December 2026 Claude Code, connected to [Telegraph's MCP server](https://github.com/telegraphprotocol/telegraph-mcp), worked through one job: who is exposed to the December 2026 Yotpo incident, what had Yotpo published, and how long do its incidents last?

| Asked | Answered by | Result | Cost |
|---|---|---|---|
| Was Kmart Australia affected, and what did it tell customers? | Telegraph's own routing, five paid searches | Yes; names, emails, order numbers and products purchased, from press reports | $0.05 |
| Was Kmart affected by the Yotpo breach? | 7116 | Yes, with the ABC News quote, page and date | $0.01 |
| Which companies are exposed to the Yotpo breach? | 7116 | 39 named companies, 30 with a published breach statement | $0.01 |
| Was Yotpo reporting an incident on 15 December 2026? | 7141 | None published for that day, with the dates the record covers | $0.01 |
| How long do Yotpo incidents usually last? | 7142 | 27 closed incidents, median 1 h 3 min, longest 1 d 7 h | $0.01 |

Total $0.09 in testnet USDC, under a limit of $1 a day. **[Every request, answer and receipt](../evidence/telegraph/mcp-yotpo-incident.json)**.

On 31 December 2026 the same client worked through a second job, an accounts team about to pay a supplier:

| Asked | Answered by | Result | Cost |
|---|---|---|---|
| Should anyone type login details into the link in the supplier's email? | Telegraph's own routing, which chose another group's miner | "Safe": on none of its six lists | $0.01 |
| The same question | 7777 | `NO: do not type your login details there`: on no list, but the name borrows a bank's name and does not resolve | $0.01 |
| 2/10 Net 30 on an invoice of $5,000 dated 2026-12-01: what is due on 9 and on 15 December? | 7116 | USD 4,900.00, USD 5,000.00, final due date 2026-12-31, with the working | $0.01 |
| Is the payee the person under UK entry AQD0120? | 7761 | No: the entry's name and birth date, both differences, the code and the authority | $0.01 |

Total $0.04, each with its receipt and signal hash, in rounds scored by Telegraph the same day. Three earlier wordings were refused by the node before any payment, because the intent requires an order number and a vendor, or does not take the field sent; they are listed in the file as the error cases. **[Every request, answer and receipt](../evidence/telegraph/mcp-supplier-payment-31dec.json)**.

**Repeat it.** Connect the MCP with your own Anjoman key:

```bash
claude mcp add telegraph -e TELEGRAPH_API_KEY=$TELEGRAPH_API_KEY -e TELEGRAPH_DAILY_LIMIT_USD=1 -- npx -y @telegraphprotocol/telegraph-protocol-mcp@latest
```

Then ask your agent to call `telegraph_ask_miner`. 7141 and 7142 take a plain question:

```json
{"miner": "moneyowed-provider-record", "question": "Was Yotpo reporting an incident on 15 December 2026?"}
```

For company questions to 7116, name its endpoint:

```json
{"miner": "moneyowed-supplier-links", "endpoint": "/supplier-links", "method": "GET", "payload": {"question": "Was Kmart affected by the Yotpo breach?"}}
```

Without the endpoint, Telegraph treats the question as a purchase-order check and refuses it for lacking a `po_number` and `vendor`. That refusal is in the record too, and cost nothing.

## 7116: supplier links

**Three kinds of record, kept apart in the answer:**

| Field | Source | Carries a value? |
|---|---|---|
| `suppliers`, `customers` | Australian federal contract notices ([AusTender](https://api.tenders.gov.au), CC BY 3.0 AU), December 2025 onwards | yes: AUD, with the notice number |
| `company_links` | [links/companies.json](../links/companies.json): 149 links for Woolworths, Coles, Bunnings, Kmart, Officeworks, NAB, Commonwealth Bank, Westpac, ANZ, ALDI, and the retailers hit through Yotpo and Bazaarvoice, each a published sentence with its page and date | only where the source states one |
| `disclosed` | Australia Post's integration partners and [Port of Melbourne users](../links/port-of-melbourne.json) | no |

**Inputs:** `question`, or `organisation` with optional `direction` (`suppliers` or `customers`), `since`, `until` and `limit`. A contract notice number (`po_number=CN4292429`) is checked against the register, with the supplier and amount if given.

**Where a supplier has stated the effect of an incident at its customer**, `impact` repeats it as the supplier's own statement. The miner adds no estimate.

**A question can name two companies.** "Was Kmart affected by the Yotpo breach?" gives their link first. If no link is held, the answer says so, and that this does not prove there is none.

**Breach lists.** A retailer is listed under Yotpo or Bazaarvoice only when it told customers itself or a news outlet reports that it did. Names that rest on social media posts or a security firm's report are left out. A company that says it had stopped using the provider is marked `stopped`.

**Check the company links yourself:**

```bash
node scripts/links-check.js            # re-reads every page behind the 149 links
node scripts/links-check.js Bunnings   # one company
```

It fails if a quote is no longer on its page. A page that refuses the request is counted as unread, never as confirmed. PDF sources need `pdftotext`.

**To add a company link,** add a row to `links/companies.json` (buyer, supplier, what is supplied, date or `null`, publisher, page, exact quote) and run the checker. No code change is needed.

**Limits**
- Company links are the ones someone has published, each with its date, so the reader can judge its age. Deals known to have ended are left out (Coles and Palantir).
- The federal register covers Australian Government agencies and their suppliers only.
- A link shows two organisations are connected. It does not show that an incident at one harmed the other.
- **Orders split to stay under an approval limit** are judged together: three orders of USD 4,900 to one supplier on one day, against a limit of USD 5,000, are `split_order`, USD 9,700 over. Amounts in different currencies are never added.
- **An order export** in the question, with commas or semicolons, is added up line by line and held against its approval limit and budget. **Supplier quotes** are brought to one unit and compared.
- **Payment terms such as 2/10 Net 30** are worked out to the day ([src/poterms.js](../src/poterms.js)): the amount due on each payment date in the question, the last day of the discount and the final due date. An invoice of USD 5,000 dated 2026-12-01 is USD 4,900 if paid on 2026-12-09, USD 5,000 on 2026-12-15, and due on 2026-12-31. **An invoice in another currency than its order** is `NOT A VALID MATCH`. **Why one person may not set up the vendor, approve the order and release the payment** is explained, and a described case of it is called a conflict.

## 7141: provider record

**Held:** Google Cloud by region, and 25 status pages, read again every hour. Each raw page is archived with its sha256. AWS and Microsoft do not allow their status history to be used in a paid service, so none is held: a question about AWS or Azure gets that reason and the address of the provider's own page.

**Inputs:** `question`, or `provider` with optional `region`, `at` and `as_of`. Times are read in the zone given ("9am Sydney time") and shown in UTC.

- **`as_of` replays a moment.** Only what the provider had written by then is used, so an incident resolved later still shows as open.
- **It reports the provider's claim.** "No incident published" is never turned into "the service was up".
- **A region is never borrowed.** An incident that names no region is reported apart.
- **Outside the record's dates** the answer is "not known".
- **A question with only a web address** gets a live check of that address, with the time it was made. When asked for, the answer adds the remote IP address and the times for the name lookup, connection and TLS handshake.
- **Probes that alternate between success and failure** are reported as degraded and flapping, with what to check first.
- **Minutes down in several regions**, given in the question, are counted by the rule stated there and held against the goal.
- **A reply that arrives after the monitor has stopped waiting** ("200 after 28 seconds, timeout 10 seconds") is classed as a failed check by timeout, with what the working TCP and TLS steps rule out. A reply inside the timeout passes, however slow.

## 7142: outage history

**Inputs:** `question`, or `provider` with optional `region`, `component`, `since` and `as_of`.

**Returns** the number of closed incidents, the median, the 90th percentile (only with 10 or more), the longest with its link, and how many ran past 1 hour, 4 hours, 24 hours, 7 days and 30 days.

Open incidents, scheduled maintenance and notices posted later with no length are left out and counted. These are lengths of past incidents, not a forecast.
- **A GraphQL reply with an `errors` entry** is degraded, or unhealthy when `data` is null, although its status is HTTP 200.
- **One probe result** in the question ("GET /health -> HTTP 502") is judged as given: healthy, unhealthy or not confirmed.

## 7115: SLA terms

**Input:** the complete `question`, with its figures. `detail=full` adds the working, the assumptions and the missing facts.

It handles uptime targets, one or several outages, excluded maintenance, response and resolution limits, and shares such as "182 of 200 tickets in time". If a needed figure is missing, `compliant` is `null` and the answer names the figure.

- **Percentile targets** (p95, p99) are worked out from the listed readings by nearest rank, and the answer shows which reading decided it.
- **An automatic receipt is not a reply.** With a first-response limit, the clock runs until a person answers.
- **Tickets nobody answered** count as missed, unless the question says that they do not.
- **Maintenance that was announced too late** counts as downtime: when the terms leave out planned work only with a stated notice ("at least 5 days ahead") and the notice given was shorter, its minutes are added, and the answer names that rule as the one that decided it.
- **Incidents quoted from a status page with the minutes each stayed open**: for a provider whose record is held, the month is measured from that record under the provider's own SLA terms, since open time is not outage time; the answer says so and shows the sum of the quoted minutes beside it. For any other provider the quoted minutes are added up and shown.

```bash
curl -sG $B/sla-terms --data-urlencode "question=SLA: 98% of tickets answered on time. 360 tickets, 7 answered late, 13 never answered. Met?"
# SLA NOT MET: 340 of 360 were answered on time, which is 94.4444% against a 98% target.
curl -sG $B/triage --data-urlencode "question=We have an SQL injection in our public shop (CVSS 8.1) and a CVSS 9.1 flaw in the internal wiki. The shop flaw is being exploited. Which first?"
# FIRST: public shop, although its CVSS is lower, because it is already being exploited.
curl -sG $B/links --data-urlencode "question=Three purchase orders of USD 4,900 each were raised on the same day to the same supplier. The approval limit is USD 5,000. Should they be approved?"
# NOT VERIFIED: this is a split order, USD 14,700 together, USD 9,700 over the limit.
```

## The seventeen payment miners

Each takes a plain `question`, like the others. Three show what to expect:

```sh
curl -sG $B/payment-risk --data-urlencode 'question=Our supplier emailed new bank details and asks us to pay $48,000 today. Is it fraud?'
curl -sG $B/transfer-check --data-urlencode 'question=Did 0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a send 100 USDC to 0x0510b1a8b756836e0563358737d445aa8589cfe7?'
curl -sG $B/delivery --data-urlencode 'question=Ordered on 3 December 2026 with delivery within 5 business days. It arrived on 11 December 2026. On time?'
```

The first is high risk until someone calls back on a number already on file. The second is real but moved 92.86 USDC, so the claim is refused with the difference. The third was due on 10 December and came a day late.

- **7973 currency conversion** (`/miner/currency`): What an amount is in another currency at the European Central Bank's reference rate, for the latest day or any working day since 1999; a rate or bank margin stated in the question is worked out and held against the published one.
- **7974 wallet balance** (`/miner/wallet-balance`): What a wallet holds now and whether it covers an amount: the chain's own coin and USDC, USDT, DAI or WETH, by address or ENS name, on nine networks. Says when a wallet has tokens but no coin for the fee.
- **7975 delivery window** (`/miner/delivery`): When a delivery is due and whether it was late: business days, promised dates, time slots, cut-off times and late charges from the question, and the published range of UPS, FedEx, USPS, Royal Mail and DHL services.
- **7976 transfer check** (`/miner/transfer-check`): Whether a claimed crypto payment is real and right: amount, token, receiver, sender and network are each held against the transaction's receipt, and a token that only borrows a known name is called out.
- **7977 company financials** (`/miner/financials`): A company's filed figures from the SEC beside a year earlier, with margins, ratios and the warning signs a buyer looks for; figures written in the question are worked out as they stand; market cap, volume and supply for a crypto asset.
- **7978 payment risk** (`/miner/payment-risk`): How likely a payment request or card order is a fraud, by fixed rules over the signs told in the question and the checks already made, with a score, a level and the next step. An amount or a name alone is never judged.
- **7979 transaction lookup** (`/miner/transaction`): What one blockchain transaction did: confirmed, reverted, pending or not found, with its block, time, sender, receiver, amounts and fee. Seven EVM chains, Solana and Bitcoin; the network is found when it is not named.
- **7982 network fee** (`/miner/network-fee`): What a transaction costs on a network now: the gas price in gwei and the cost of a transfer, a token transfer and a swap in coin and dollars, on seven EVM chains, Bitcoin and Solana, one by one or side by side. For example: [Which network is cheapest to send a payment on right now?](https://moneyowed.vercel.app/miner/network-fee?question=Which%20network%20is%20cheapest%20to%20send%20a%20payment%20on%20right%20now%3F); [What is the current gas price in gwei on Ethereum?](https://moneyowed.vercel.app/miner/network-fee?question=What%20is%20the%20current%20gas%20price%20in%20gwei%20on%20Ethereum%3F); [How much does 65,000 gas at 12 gwei cost if ETH is $3,000?](https://moneyowed.vercel.app/miner/network-fee?question=How%20much%20does%2065%2C000%20gas%20at%2012%20gwei%20cost%20if%20ETH%20is%20%243%2C000%3F).
- **7983 token supply** (`/miner/token-supply`): How many of a token exist, read from its own contract on each network with the block and the part held at burn addresses. Bridged copies are left out of the sum, and a stated supply is held against the contract. For example: [How much USDC exists across all chains?](https://moneyowed.vercel.app/miner/token-supply?question=How%20much%20USDC%20exists%20across%20all%20chains%3F); [A project claims PEPE supply is 420.69 trillion. Verify.](https://moneyowed.vercel.app/miner/token-supply?question=A%20project%20claims%20PEPE%20supply%20is%20420.69%20trillion.%20Verify.); [How many SHIB have been burned?](https://moneyowed.vercel.app/miner/token-supply?question=How%20many%20SHIB%20have%20been%20burned%3F).
- **7984 lending rate and late-payment interest** (`/miner/lending-rate`): What a late invoice owes in interest by UK or EU law, what a loan or an early-payment discount costs, and the published rates behind them: SOFR, federal funds, US prime, Treasury yields, the ECB and the Bank of England. For example: [A UK customer is 45 days late on a £12,000 invoice. How much statutory interest can I charge?](https://moneyowed.vercel.app/miner/lending-rate?question=A%20UK%20customer%20is%2045%20days%20late%20on%20a%20%C2%A312%2C000%20invoice.%20How%20much%20statutory%20interest%20can%20I%20charge%3F); [Supplier offers 2/10 net 30. What annual rate is that?](https://moneyowed.vercel.app/miner/lending-rate?question=Supplier%20offers%202%2F10%20net%2030.%20What%20annual%20rate%20is%20that%3F); [What are SOFR, its 30-day average and the US prime rate?](https://moneyowed.vercel.app/miner/lending-rate?question=What%20are%20SOFR%2C%20its%2030-day%20average%20and%20the%20US%20prime%20rate%3F).
- **7985 economic figures** (`/miner/economy`): A country's published inflation, unemployment, GDP, debt, trade and policy rate, each with its month or year and publisher. Price clauses, real rates and index changes are worked out. For example: [What was the latest US CPI year-over-year print?](https://moneyowed.vercel.app/miner/economy?question=What%20was%20the%20latest%20US%20CPI%20year-over-year%20print%3F); [My US supplier wants 9% more because of inflation. Is that justified?](https://moneyowed.vercel.app/miner/economy?question=My%20US%20supplier%20wants%209%25%20more%20because%20of%20inflation.%20Is%20that%20justified%3F); [Our $12,000 contract is indexed to CPI at 3.4%. New price?](https://moneyowed.vercel.app/miner/economy?question=Our%20%2412%2C000%20contract%20is%20indexed%20to%20CPI%20at%203.4%25.%20New%20price%3F).
- **7986 product code** (`/miner/product-code`): Whether the number on a product is real: the check digit of a barcode (GTIN, UPC, EAN), ISBN, IMEI or VIN, the GS1 office behind the prefix, and the product or vehicle listed under it. A right number is never called proof of a genuine item. For example: [GTIN 4006381333932 valid?](https://moneyowed.vercel.app/miner/product-code?question=GTIN%204006381333932%20valid%3F); [VIN 1HGCM82633A004352, seller says it is a 2003 Honda Accord](https://moneyowed.vercel.app/miner/product-code?question=VIN%201HGCM82633A004352%2C%20seller%20says%20it%20is%20a%202003%20Honda%20Accord); [Is a product with barcode prefix 890 made in India?](https://moneyowed.vercel.app/miner/product-code?question=Is%20a%20product%20with%20barcode%20prefix%20890%20made%20in%20India%3F).
- **7987 credit figures** (`/miner/credit-figures`): A credit score held against its published scale and band (FICO, VantageScore, UK bureaus, D&B PAYDEX), and debt-to-income or credit use worked out from the amounts. Nobody's credit file is read. For example: [Is a FICO score of 720 good?](https://moneyowed.vercel.app/miner/credit-figures?question=Is%20a%20FICO%20score%20of%20720%20good%3F); [PAYDEX of 78 for a customer, should I give net 30?](https://moneyowed.vercel.app/miner/credit-figures?question=PAYDEX%20of%2078%20for%20a%20customer%2C%20should%20I%20give%20net%2030%3F); [Monthly debts are $2,150 and gross monthly income is $6,000. What is the DTI?](https://moneyowed.vercel.app/miner/credit-figures?question=Monthly%20debts%20are%20%242%2C150%20and%20gross%20monthly%20income%20is%20%246%2C000.%20What%20is%20the%20DTI%3F).
- **7988 card payment risk** (`/miner/card-risk`): How risky one payment is to accept: fast repeated attempts, failed address or code checks, countries that do not agree, easy-to-resell goods and a new buyer count against it; 3-D Secure and a clean record count for it. A shop's chargeback rate is worked out too. For example: [Score the chargeback risk of a $2,400 electronics purchase on a card that made 6 attempts in 10 minutes.](https://moneyowed.vercel.app/miner/card-risk?question=Score%20the%20chargeback%20risk%20of%20a%20%242%2C400%20electronics%20purchase%20on%20a%20card%20that%20made%206%20attempts%20in%2010%20minutes.); [We had 180 chargebacks on 9,000 transactions this month. Is our rate too high?](https://moneyowed.vercel.app/miner/card-risk?question=We%20had%20180%20chargebacks%20on%209%2C000%20transactions%20this%20month.%20Is%20our%20rate%20too%20high%3F); [Returning customer, $45 order, AVS and CVV match, 3DS passed](https://moneyowed.vercel.app/miner/card-risk?question=Returning%20customer%2C%20%2445%20order%2C%20AVS%20and%20CVV%20match%2C%203DS%20passed).
- **7989 travel claim** (`/miner/travel-claim`): Whether a US airport or a New York, London, Boston or Chicago line is disrupted now, from the operators' own feeds, and what an airline owes for a late, cancelled or overbooked flight, worked out from the route, the delay and the notice under EU, UK and US rules. For example: [My flight from Paris to New York arrived 5 hours late because of a technical fault. What am I owed?](https://moneyowed.vercel.app/miner/travel-claim?question=My%20flight%20from%20Paris%20to%20New%20York%20arrived%205%20hours%20late%20because%20of%20a%20technical%20fault.%20What%20am%20I%20owed%3F); [Is there a ground stop or delay at JFK right now?](https://moneyowed.vercel.app/miner/travel-claim?question=Is%20there%20a%20ground%20stop%20or%20delay%20at%20JFK%20right%20now%3F); [London Underground Northern line](https://moneyowed.vercel.app/miner/travel-claim?question=London%20Underground%20Northern%20line).
- **7990 return window** (`/miner/return-window`): Whether a purchase can still go back, the last day, and what comes back after fees, from the policy and dates in the question. The windows of Amazon, Apple, IKEA US and Zappos were read on their own pages; seven others are given as reported and marked as not confirmed. For example: [Returns are accepted within 30 days of delivery with a 15% restocking fee on opened items. It was delivered on 10 December 2026, I opened it and paid $200. What do I get back?](https://moneyowed.vercel.app/miner/return-window?question=Returns%20are%20accepted%20within%2030%20days%20of%20delivery%20with%20a%2015%25%20restocking%20fee%20on%20opened%20items.%20It%20was%20delivered%20on%2010%20December%202026%2C%20I%20opened%20it%20and%20paid%20%24200.%20What%20do%20I%20get%20back%3F); [I bought a lamp at IKEA 200 days ago and opened it. Can I return it?](https://moneyowed.vercel.app/miner/return-window?question=I%20bought%20a%20lamp%20at%20IKEA%20200%20days%20ago%20and%20opened%20it.%20Can%20I%20return%20it%3F); [Store policy: 14-day return window from purchase date. Bought 3 March 2027, want to return 18 March 2027. Allowed?](https://moneyowed.vercel.app/miner/return-window?question=Store%20policy%3A%2014-day%20return%20window%20from%20purchase%20date.%20Bought%203%20March%202027%2C%20want%20to%20return%2018%20March%202027.%20Allowed%3F).
- **7991 ticket refund** (`/miner/ticket-refund`): What a ticket's own terms give back and what a change costs: penalties, booking fees, fare differences and free-change deadlines, with the US 24-hour rule and the refund due when the airline cancels. Rules that are not in the question are not guessed. For example: [Fare EUR 80, refundable with a cancellation penalty of EUR 12. Date change fee EUR 5. Separate booking fee EUR 9 is non-refundable. How much cash comes back if I cancel?](https://moneyowed.vercel.app/miner/ticket-refund?question=Fare%20EUR%2080%2C%20refundable%20with%20a%20cancellation%20penalty%20of%20EUR%2012.%20Date%20change%20fee%20EUR%205.%20Separate%20booking%20fee%20EUR%209%20is%20non-refundable.%20How%20much%20cash%20comes%20back%20if%20I%20cancel%3F); [Flex fare: change free until 24 hours before departure, then 70 dollars plus the fare difference. I change 10 hours before and the new fare is 45 dollars higher. What do I pay?](https://moneyowed.vercel.app/miner/ticket-refund?question=Flex%20fare%3A%20change%20free%20until%2024%20hours%20before%20departure%2C%20then%2070%20dollars%20plus%20the%20fare%20difference.%20I%20change%2010%20hours%20before%20and%20the%20new%20fare%20is%2045%20dollars%20higher.%20What%20do%20I%20pay%3F); [I bought a JFK to AMS ticket from the airline 12 hours ago for departure 10 days from now. Can I cancel for a full refund?](https://moneyowed.vercel.app/miner/ticket-refund?question=I%20bought%20a%20JFK%20to%20AMS%20ticket%20from%20the%20airline%2012%20hours%20ago%20for%20departure%2010%20days%20from%20now.%20Can%20I%20cancel%20for%20a%20full%20refund%3F).

A ground parcel inside the US gets an estimate from the road distance between the two cities, marked `is_estimate`. A company's market cap needs a share price, which is not read here: the answer gives the shares outstanding as filed, or works it out from a price in the question. A balance is the balance now.

## When a question brings its own readings

Many questions already contain the evidence: probe counts by region, a captured reply, downtime against a commitment, an order export. Those are judged by arithmetic on what was given. A live check is never used in place of an earlier reading.

## Run them yourself

```bash
npm install
npm test                                             # 732 tests, one to two minutes, no keys needed
npm start                                            # company links and SLA terms answer straight away
node scripts/links-austender.js 2025-12 2026-12      # federal contract notices, month by month
node scripts/links-documents.js                      # the Australia Post list
node scripts/status-build.js --collect               # provider status records
node src/sanctionsbuild.js data/sanctions            # the four sanctions lists (7761)
python3 src/ukregister.py data/registry              # UK company register, a large monthly file (7765)
node src/paybuild.js data/payment                    # card prefixes (7780)
```

The other miners need no preparation: they read their sources live, or fetch and keep a list at the first question. How often each stored set is refreshed on our server is in the [runbook](../RUNBOOK.md#what-runs).

The pulled records go into `data/`, which is not in the repo. Google Cloud and the other SLA vendors also need `npm run collect` first.

## Questions that bring their own record

When a question quotes a record, that record is judged in code and nothing is looked up in its place.

| Quoted in the question | What is checked | Miner |
|---|---|---|
| An order extract (YAML, JSON, XML, CSV or `::` rows) | every line, the subtotal, charges and total; supplier, cost centre and amount asked; sign-off limit; budget still free after earlier commitments | 7116 |
| An approval log | whether one person both raised and approved the order, and whether they changed the supplier's bank details | 7116 |
| A system search with no result | the order is reported as not found, whatever document the supplier sent | 7116 |
| Counts (orders and late orders per site, attempts and failures, calls less those the terms leave out) | the share that met the standard, against the target | 7115 |
| Credit bands | which credit the measured uptime earns | 7115 |
| A captured reply with its JSON body | the stated rule, empty fields, and an error in the body behind a success status | 7142 |

An extract that shows no approval is never called verified.

7115 also answers questions about [Upptime's published summary](https://github.com/upptime/upptime/blob/master/history/summary.json): it reads the file at the commit time named in the question and gives both figures with the commit. A provider we hold a record for is held to the target the question names, with the provider's own published target beside it.

```bash
curl -sG https://moneyowed.vercel.app/miner/sla-terms --data-urlencode "question=Site A: 230 orders, 43 late. Site B: 950 orders, 7 late. Target 92% on time over all orders. Met?"
# SLA MET: 1,130 of 1,180 met the standard, which is 95.7627% against a 92% target.
```

## Figures stated in a sentence

The same holds when the facts come as plain sentences. Each row below is worked out from what the question states.

| Stated in the question | What the answer gives | Miner |
|---|---|---|
| Probe counts ("288 probes, 5 failed") and a target | the uptime, whether the target was met, and how many failures the target allows | 7141 |
| A health reply with a flag in its body (`"healthy": false`, `"db": "degraded"`) | unhealthy or degraded: the body outranks the 200, and a slow reply is held against the stated limit | 7142 |
| The length of the month, tickets answered in time, an outage partly inside excluded maintenance | the uptime or the share that met the standard, against the target | 7115 |
| A site asked about "right now", with no figures | one live reading, said as that, and what a verdict for the period would need | 7115 |
| Several deliveries, several payments, one invoice at two amounts in two records | what to pay and what to hold, what is still owed, and a swap of two digits named as a typing slip | 7778 |
| A receipt with gross and net weight | packaging billed as goods, in money | 7778 |
| Order lines, a stated total and an approval limit | every line multiplied out, the total checked, the limit applied to the right total | 7116 |
| Two or more orders with their amounts, an approval limit for each order and a ceiling with what is already used | the orders added up against the limit (a split order) and against what the ceiling still leaves, with the amount over each | 7116 |
| An order between two companies of one group at cost plus a percentage | the cost base and the mark-up the total implies, and the internal records that have to confirm it | 7116 |
| An invoice in another currency with a booking rate and a payment rate | every stated conversion recomputed, the realised exchange gain or loss, and the ledger postings | 7778 |
| A certified amount, a tax rate and the payer's deductions (retention, advance recovery, tax withheld) | each deduction in money and the net amount paid out, in the number format of the question | 7778 |
| A subscription total, its term, the day it was switched on and the day billing starts | the monthly charge, the months billed without service, and the corrected schedule by year | 7778 |
| A list of findings "inside" one named system, one of them filed under a phone system | the order by exploitation and score, with the finding that cannot run on that system put last until it is confirmed | 7762 |
| Code that makes a token or password with an ordinary random generator | predictable randomness, named as the weakness, with how an attacker uses it and the fix | 7775 |
| "Does its DMARC record actually stop forged mail?" | yes, partly or no, from what the published policy asks receivers to do | 7764 |
| A company name that is not listed but opens like the companies of one designated group | no match, with the listed names of that group and the ownership check to make before clearing | 7761 |
| A published test card number, or one of Google's Safe Browsing test pages | the number or page named as a test entry, so a "valid" or "listed" result is not taken for a live account or a real threat | 7780, 7777 |
| A request for the TLS or connection time of an address | name lookup, TCP connection and TLS handshake in milliseconds, with the address answered | 7141 |
| Who raised an order and who approved it, with the policy threshold | self-approval above the threshold is not a valid approval | 7116 |
| A supplier's legal name and the holder of the bank account | a payee that is not the supplier fails the check, however similar the name | 7723 |
| A CVSS vector by itself | its base score by the published formula, what each part says, and how soon to act | 7762 |
| Findings with exposure given as a field (`internet_exposed=false`) | the order of work, with exposure and the value of the asset counted | 7762 |
| "The quarter that ended in October 2026" | the report for that period, the days from period end to filing, and a late-filing notice when there was one | 7716 |
| A DMARC policy named in the question | yes or no on that value, with the policy the domain publishes | 7764 |
| A package version and a CVE number | the advisory that names the package and the release that fixes it | 7775 |
| A name and a list entry, both quoted | compared part by part: distinctive name, line of business, legal form, country | 7761 |
| A card processor's check results (security code, postcode, 3-D Secure, fraud screen) | verified, not verified or partly verified, and what each check does and does not show | 7780 |
| An address that shows a brand or a whole other site in front of an unrelated domain | suspicious, though it is on no list | 7777 |
| A look-alike name asked about as "the real site" | no, with the reason: punycode letters or a borrowed name | 7777 |
| An invoice, its payments and a credit note | what is owed after the credit, and the overpayment or the balance | 7778 |
| One invoice posted twice in the ledger | the amount the ledger is overstated by, and which posting to reverse | 7778 |
| An invoice date, its terms (net 30) and the day it was paid | the due date, and the days late or on time | 7778 |
| Order lines with freight or delivery charges, a stated total and a budget | the total with the charges added, and the amount over or under the budget | 7116 |
| An order date, "delivery within 45 days" and the day the goods arrived | the last day allowed, and the days late or on time | 7116 |
| A period end, the filer class and the filing date | the SEC deadline with a weekend moved to Monday, and the days late or early | 7716 |
| A company number and a company name together | whether the number belongs to that company | 7765 |
| A score a scanner or a vendor gave for a CVE | whether it is right, and which source or CVSS version the other figure comes from | 7763 |
| Findings described in words, with no score | the usual CVSS for that kind of flaw, said as that, and the order of work | 7762 |
| A target said in words ("four nines") and outages as clock times | the percentage it means, the minutes summed, met or not | 7115 |
| A certificate's dates and today's date | in date or expired, and the days left | 7771 |
| Lines of a server config (`ssl_protocols`, `server_tokens`) | old TLS versions and a version banner as findings; sound settings named as right | 7775 |
| A package name that its registry does not hold | a high finding: no such public package, and why that name is a risk | 7775 |
| What an address did, in numbers ("4,000 requests to /wp-login.php in one hour") | a risk score from that evidence, named as the asker's, beside what the lists show | 7776 |
| A tax number in no form its country issues ("VAT DE12345") | a failed tax check, with the form that country uses | 7723 |

```bash
curl -sG https://moneyowed.vercel.app/miner/provider --data-urlencode "question=Our monitor probed api.acme.io 288 times yesterday and 5 probes failed. What was the uptime, and did it meet a 99% target?"
# UPTIME 98.2639%, THE 99% TARGET IS MISSED: 283 of 288 probes succeeded and 5 failed ...
curl -sG https://moneyowed.vercel.app/miner/links --data-urlencode "question=PO-7781 is for 40 laptops at USD 1,150 each and shows a total of USD 48,000. The approval limit is USD 50,000. Is the PO total right and is it within the limit?"
# THE TOTAL IS WRONG: it should be USD 46,000.00, not USD 48,000.00, which is USD 2,000.00 too high ...
curl -sG https://moneyowed.vercel.app/miner/invoice-match --data-urlencode "question=Invoice total is USD 5,000. Payments received: USD 2,000 on 1 December and USD 2,500 on 15 December. What is still outstanding?"
# USD 500.00 IS STILL OUTSTANDING ...
curl -sG https://moneyowed.vercel.app/miner/triage --data-urlencode "question=Score this vector and say how urgent it is: CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"
# CVSS 9.8, CRITICAL: fix it this week, and now if the system faces the internet ...
```

```bash
curl -sG https://moneyowed.vercel.app/miner/invoice-match --data-urlencode "question=Invoice dated 14 January 2025 for \$12,000 on net 30 terms. It was paid in full on 20 February 2025. Was it paid late?"
# PAID LATE BY 7 DAYS. Net 30 from the invoice date of 14 January 2025 gives a due date of 13 February 2025 ...
curl -sG https://moneyowed.vercel.app/miner/links --data-urlencode "question=PO-8841 was raised on 3 March 2026 and requires delivery within 45 days. The goods arrived on 20 April 2026. Was delivery on time?"
# NO: DELIVERED 3 DAYS LATE. 3 March 2026 + 45 days = Friday, 17 April 2026 ...
curl -sG https://moneyowed.vercel.app/miner/filings --data-urlencode "question=The fiscal quarter ended on 30 September 2026 and the company is a large accelerated filer. It filed its 10-Q on 12 November 2026. Was the filing on time?"
# LATE: filed 12 November 2026, 3 days after the deadline of 9 November 2026 ...
curl -sG https://moneyowed.vercel.app/miner/security-review --data-urlencode "question=Our nginx config has 'ssl_protocols TLSv1 TLSv1.1 TLSv1.2;' and 'server_tokens on;'. Any security problems?"
# NEEDS WORK: 2 findings (1 medium, 1 low). 1. Medium: TLS 1.0 or 1.1 switched on; both were retired by RFC 8996 ...
curl -sG https://moneyowed.vercel.app/miner/ip-reputation --data-urlencode "question=45.155.205.233 requested /wp-login.php 4,000 times in one hour. How risky is it?"
# HIGH RISK ON WHAT THE QUESTION REPORTS, risk 85 of 100 ...
```

## General questions in a miner's subject

A buyer does not always bring a record. "What is the OFAC 50 percent rule?" names no party to screen, and "How much downtime does 99.95% allow in a year?" brings no outage. Each miner holds fixed answers for the general questions of its own subject, written from the published rules (RFCs, SEC rules, OFAC guidance, the CVSS specification, ISO 13616 and the like), and gives one only when the question holds nothing it could check. An answer of this kind ends with "General answer from the published rules; no record was read for it", and its `status` is `explained`. A question outside the miner's subject still gets the plain reply that there was nothing to check.

A question that states its own figures is worked out from them, with the sum shown ([src/worked.js](../src/worked.js) and, for everyday wording, [src/told.js](../src/told.js) and [src/figures.js](../src/figures.js) and [src/told2.js](../src/told2.js); tests in [test/worked.test.js](../test/worked.test.js) and [test/told.test.js](../test/told.test.js)): an order against an approval limit, a short delivery against its tolerance, the service credit from its bands, a reply time in business hours, the uptime left by an outage between two clock times, checks counted by city, the tax inside a total, a closing balance, or two records that differ by swapped digits. If a needed figure is missing or can be read two ways, nothing is worked out and the miner says what to send.

| Miner | Examples of what it explains |
|---|---|
| 7115 | what a target allows in a day, week, month or year, worked out; SLA, SLO and SLI; what counts as downtime; service credits |
| 7116 | what to check before approving an order; blanket orders; the three-way match; split orders |
| 7141, 7142 | ping against an HTTP check; how often to probe; 502, 503 and 504; what a status page does not show |
| 7716 | the deadlines for 10-K, 10-Q and 8-K by filer class; NT 10-K and NT 10-Q |
| 7723 | the checks before a first payment; a request to change bank details; which register confirms which number |
| 7761 | the OFAC 50 percent rule; how often to screen again; a false match |
| 7762, 7763 | CVSS, EPSS and KEV; base, temporal and environmental scores; RESERVED, REJECTED and DISPUTED records |
| 7764 | SPF endings (`-all`, `~all`); DMARC `p=quarantine`, `p=reject` and `pct`; DKIM selectors |
| 7765 | which register holds a kind of company; struck off, dissolved, in liquidation |
| 7770, 7771 | A, AAAA, CNAME and TTL; DV, OV and EV; how a certificate is revoked; the longest validity allowed |
| 7775 | SAST and DAST; an SBOM; why TLS 1.0 and 1.1 are retired |
| 7776, 7777 | a blocklist against a reputation score; a Tor exit; a shortened link; what to do after a click |
| 7778, 7780 | credit notes; the three-way match; IBAN against SWIFT; what a BIN is |

```bash
curl -sG https://moneyowed.vercel.app/miner/sla-terms --data-urlencode "question=How much downtime does 99.95% allow in a year?"
# 99.95% allows 4 h 22 min of downtime in a year (365 days) (262.8 min). Worked out as period minutes × (100 − target) / 100 ...
curl -sG https://moneyowed.vercel.app/miner/sanctions --data-urlencode "question=What is the OFAC 50 percent rule?"
# OFAC's 50 percent rule: an entity owned 50% or more, directly or indirectly, by one or more blocked persons is itself blocked ...
```

## Questions about an earlier day

Most of these records hold today's state. When a question asks about an earlier day, the answer says first what the record can show for that day, then gives today's record under its own date, so today's state is never passed off as the past.

| Miner | What it says for an earlier day |
|---|---|
| 7761 sanctions | from each list's own listing date: already listed, not yet listed, or not shown either way where the list carries no date |
| 7765 company register | from the incorporation date: on the register that day or not yet registered; the status that day only where the record dates it |
| 7762 fix first | the order of work on that day's record: what had been published and what was already in CISA's exploited list by then |
| 7141 provider record | what the provider had published by that moment, using nothing written later |
| 7770, 7771, 7764, 7776, 7777 | that DNS, a live certificate and the threat lists keep no history here, then today's record |

```bash
curl -sG https://moneyowed.vercel.app/miner/sanctions --data-urlencode "question=Was Sovcomflot on the EU list as of 1 January 2023?"
# AS OF 1 JANUARY 2023: already on the UK Sanctions List (listed 24 March 2022); not yet on the EU consolidated list (listed 24 June 2024) ...
curl -sG https://moneyowed.vercel.app/miner/dns --data-urlencode "question=What was the A record of github.com on 1 June 2020?"
# NOT KNOWN FOR 1 JUNE 2020: DNS keeps no history, so what the name answered then cannot be read here ... What follows is today's record ...
```

## Questions about the check itself

Some questions are not about one supplier or one figure, but about how the check is done or what a reply holds.

| Asked | What the answer gives | Miner |
|---|---|---|
| Which registry or authority confirms a kind of number (CNPJ, GSTIN, EU or UK VAT, EIN, ABN, SIRET, LEI and others), with no number given | who keeps it, where to read it, and the status word that passes | 7723 |
| Who receives mail for a domain | its MX records, lowest number first, and whose service they are | 7764 |
| A failed message with the policy quoted (`DMARC: fail (p=reject)`) | spoofing likely, and what that policy asks a receiver to do with it | 7764 |
| One reading of an address, with a time stamp beside it | the live reading and the time it was taken | 7141, 7142 |
| A field of the reply or a response header ("the args object", "what ETag comes back") | the value copied from the live reply | 7142 |
| A site whose certificate has expired or names another host | a failed check, said as a certificate fault on a running server and not as an outage | 7141, 7142 |
| Downtime in minutes over "a span of 30 days", with a cloud region named | the sum against the target, not the provider's incident record | 7141 |
| The weekday a report was filed | the weekday with the date | 7716 |

```bash
curl -sG https://moneyowed.vercel.app/miner/vendor --data-urlencode "question=Which registry must a Brazilian company consult to confirm a CNPJ is active?"
# THE RECEITA FEDERAL DO BRASIL. For a CNPJ, the federal tax authority keeps the Cadastro Nacional da Pessoa Jurídica ...
curl -sG https://moneyowed.vercel.app/miner/email-security --data-urlencode "question=Who handles incoming mail for stripe.com?"
# MAIL FOR stripe.com IS RECEIVED BY Google Workspace (Gmail): its MX records are 10 aspmx.l.google.com; ...
curl -sG https://moneyowed.vercel.app/miner/outages --data-urlencode "url=https://httpbin.org/get?service=telegraph&probe=health" --data-urlencode "question=Which query arguments does httpbin.org/get echo back in the args object?"
# In the live reply the JSON body has args = {"probe":"health","service":"telegraph"}. ...
curl -sG https://moneyowed.vercel.app/miner/filings --data-urlencode "question=On which day of the week did Apple file its latest 10-K?"
# Yes: Apple Inc. (AAPL) filed its 10-K for the year ended 26 September 2026 (fiscal 2026) on Tuesday, 3 November 2026 ...
```

## Code, tests and definitions

The definition is the file registered with Telegraph, served word for word at the address given. Add it to `https://moneyowed.vercel.app`.

| Miner | Code | Tests | Definition |
|---|---|---|---|
| 7116 | [links.js](../src/links.js), [pocheck.js](../src/pocheck.js), [ordersheet.js](../src/ordersheet.js), [orderextract.js](../src/orderextract.js), [orderrecords.js](../src/orderrecords.js), [quotes.js](../src/quotes.js) | [links](../test/links.test.js), [pocheck](../test/pocheck.test.js), [orderrecords](../test/orderrecords.test.js), [quoted-extracts](../test/quoted-extracts.test.js), [quotes](../test/quotes.test.js) | `/miner-links.yaml` |
| 7141 | [provider.js](../src/provider.js), [statusstore.js](../src/statusstore.js), [statedcheck.js](../src/statedcheck.js), [probe.js](../src/probe.js), [httpfacts.js](../src/httpfacts.js) | [provider](../test/provider.test.js), [provider-routes](../test/provider-routes.test.js), [status-build](../test/status-build.test.js), [statedcheck](../test/statedcheck.test.js), [probe](../test/probe.test.js) | `/miner-provider.yaml` |
| 7142 | [provider.js](../src/provider.js), [statusstore.js](../src/statusstore.js), [probe.js](../src/probe.js) | [provider](../test/provider.test.js), [provider-routes](../test/provider-routes.test.js), [probe](../test/probe.test.js) | `/miner-outages.yaml` |
| 7115 | [slaterms.js](../src/slaterms.js), [slacases.js](../src/slacases.js), [upptime.js](../src/upptime.js) | [slaterms](../test/slaterms.test.js), [slacases](../test/slacases.test.js) | `/miner-terms.yaml` |
| 7716 | [filings.js](../src/filings.js) | [filings](../test/filings.test.js) | `/miner-filings.yaml` |
| 7723 | [vendor.js](../src/vendor.js) | [vendor](../test/vendor.test.js) | `/miner-vendor.yaml` |
| 7761 | [sanctions.js](../src/sanctions.js), [sanctionsbuild.js](../src/sanctionsbuild.js) | [sanctions](../test/sanctions.test.js) | `/miner-sanctions.yaml` |
| 7762 | [triage.js](../src/triage.js) | [triage](../test/triage.test.js) | `/miner-triage.yaml` |
| 7763 | [cve.js](../src/cve.js) | [cve-mail](../test/cve-mail.test.js) | `/miner-cve.yaml` |
| 7764 | [mailsec.js](../src/mailsec.js) | [cve-mail](../test/cve-mail.test.js) | `/miner-email.yaml` |
| 7765 | [registry.js](../src/registry.js), [ukregister.py](../src/ukregister.py), [registers.json](../src/registers.json) | [registry](../test/registry.test.js) | `/miner-registry.yaml` |
| 7770 | [dnscert.js](../src/dnscert.js) | [dnscert](../test/dnscert.test.js) | `/miner-dns.yaml` |
| 7771 | [dnscert.js](../src/dnscert.js) | [dnscert](../test/dnscert.test.js) | `/miner-certificate.yaml` |
| 7775 | [secreview.js](../src/secreview.js) | [secreview](../test/secreview.test.js) | `/miner-security.yaml` |
| 7776 | [ipcheck.js](../src/ipcheck.js) | [ipcheck](../test/ipcheck.test.js) | `/miner-ip.yaml` |
| 7777 | [linkcheck.js](../src/linkcheck.js) | [linkcheck](../test/linkcheck.test.js) | `/miner-link.yaml` |
| 7778 | [invoicematch.js](../src/invoicematch.js), [invoicecases.js](../src/invoicecases.js) | [invoicematch](../test/invoicematch.test.js), [invoicecases](../test/invoicecases.test.js) | `/miner-invoice.yaml` |
| 7780 | [paycheck.js](../src/paycheck.js), [paybuild.js](../src/paybuild.js) | [paycheck](../test/paycheck.test.js) | `/miner-payment.yaml` |
| 7973 | [fx.js](../src/fx.js) | [newminers](../test/newminers.test.js) | `/miner-currency.yaml` |
| 7974 | [chain.js](../src/chain.js) | [newminers](../test/newminers.test.js) | `/miner-balance.yaml` |
| 7975 | [delivery.js](../src/delivery.js) | [newminers](../test/newminers.test.js) | `/miner-delivery.yaml` |
| 7976 | [chain.js](../src/chain.js) | [newminers](../test/newminers.test.js) | `/miner-transfer.yaml` |
| 7977 | [financials.js](../src/financials.js) | [newminers](../test/newminers.test.js) | `/miner-financials.yaml` |
| 7978 | [payrisk.js](../src/payrisk.js) | [newminers](../test/newminers.test.js) | `/miner-risk.yaml` |
| 7979 | [chain.js](../src/chain.js) | [newminers](../test/newminers.test.js) | `/miner-transaction.yaml` |
| 7982 | [netfee.js](../src/netfee.js) | [ratesminers](../test/ratesminers.test.js), [ratesmore](../test/ratesmore.test.js) | `/miner-fee.yaml` |
| 7983 | [supply.js](../src/supply.js) | [ratesminers](../test/ratesminers.test.js), [ratesmore](../test/ratesmore.test.js) | `/miner-supply.yaml` |
| 7984 | [rates.js](../src/rates.js) | [ratesminers](../test/ratesminers.test.js), [ratesmore](../test/ratesmore.test.js) | `/miner-rates.yaml` |
| 7985 | [economy.js](../src/economy.js) | [ratesminers](../test/ratesminers.test.js) | `/miner-economy.yaml` |
| 7986 | [product.js](../src/product.js) | [codesminers](../test/codesminers.test.js) | `/miner-product.yaml` |
| 7987 | [credit.js](../src/credit.js) | [codesminers](../test/codesminers.test.js) | `/miner-credit.yaml` |
| 7988 | [cardrisk.js](../src/cardrisk.js) | [codesminers](../test/codesminers.test.js) | `/miner-card.yaml` |
| 7989 | [disruption.js](../src/disruption.js) | [backminers](../test/backminers.test.js) | `/miner-travel.yaml` |
| 7990 | [returns.js](../src/returns.js) | [backminers](../test/backminers.test.js) | `/miner-returns.yaml` |
| 7991 | [fare.js](../src/fare.js) | [backminers](../test/backminers.test.js) | `/miner-fare.yaml` |

The web routes of all of them are in [src/server.js](../src/server.js), and [test/server-post.test.js](../test/server-post.test.js) sends the nine newest one question each through the real server, by GET and by POST. Every other file is described in the [code map](code-map.md).

## Where each miner reads its facts

| Miner | Source | Read |
|---|---|---|
| 7116 | AusTender contract notices, company documents and the press ([links/companies.json](../links/companies.json)), USAspending for US awards | stored, contract notices daily |
| 7141, 7142 | the providers' own status pages | stored, every hour |
| 7115 | the figures in the question | nothing is fetched |
| 7716 | SEC EDGAR | live |
| 7723 | EU VIES, GLEIF, SEC EDGAR, the national registers of 7765, AusTender, and the US and UN sanctions lists | live; the lists are fetched when needed and kept for a day |
| 7761 | OFAC, EU, UN and UK lists, each from its publisher | stored, twice a day |
| 7762 | NVD, the CVE record, CISA KEV, FIRST EPSS | live, KEV kept for 6 hours |
| 7763 | NVD, the CVE record, CISA KEV | live, each kept for 6 hours |
| 7764 | the domain's public DNS, and headers in the question | live |
| 7765 | the national and state registers above, GLEIF | live; the UK file monthly |
| 7770 | Google Public DNS and Cloudflare | live |
| 7771 | the site itself and its issuer's revocation list | live; the list is kept for an hour |
| 7775 | OSV, public files on GitHub, the site itself | live |
| 7776 | abuse.ch, Emerging Threats, blocklist.de, CINS, Tor Project, IPtoASN | lists kept 1 to 6 hours; the network table for a day |
| 7777 | PhishTank, CERT Polska, Phishing.Database, MetaMask, Cloudflare security DNS, Quad9, the registry's RDAP service, and the address lists of 7776 | lists kept 6 or 12 hours; the rest live |
| 7778 | the figures in the question | nothing is fetched |
| 7780 | an open card list, OpenIBAN, GLEIF | the card list stored; the rest live |
| 7973 | European Central Bank euro reference rates | live, kept for half an hour |
| 7982 | the public nodes of the seven EVM chains and Solana, mempool.space for Bitcoin, CoinLore for coin prices | live; an old block is read from two nodes that must agree; prices kept for three minutes |
| 7983 | the token contract on public nodes; CoinLore for network coins | live, or at an old block from two nodes that must agree |
| 7984 | New York Fed, Federal Reserve H.15, US Treasury, European Central Bank, Bank of England, for today and for a past day | kept 1 to 3 hours |
| 7986 | Open Food Facts for the product name, NHTSA for a VIN; check digits by rule | live |
| 7987, 7988 | the figures and facts in the question; 7988 reads a blockchain payment from public nodes | live |
| 7989 | the FAA, MTA, TfL, MBTA and CTA status feeds; airport places from OurAirports; the passenger rules by rule | live |
| 7990 | the policy in the question; windows of eleven shops, each marked as read at the shop or as reported | read 1 January 2027 |
| 7991 | the terms in the question | live |
| 7985 | US Bureau of Labor Statistics, UK Office for National Statistics, Eurostat, World Bank, and the rates of 7984 | kept 8 to 12 hours |
| 7979, 7976, 7974 | two public nodes for each of Ethereum, Base, Polygon, Arbitrum One, OP Mainnet, BNB Smart Chain and Avalanche; one for Solana; mempool.space for Bitcoin | live |
| 7975 | the dates and terms in the question, and the service times UPS, FedEx, USPS, Royal Mail and DHL publish | the service times are in the code, read on 1 January 2027; no parcel is tracked |
| 7977 | SEC company data; [CoinLore](https://www.coinlore.com) for crypto assets | live; the crypto list is kept for three minutes |
| 7978 | the facts in the question | nothing is fetched |

A source that does not answer is named in the reply. It is never read as "no" or "clear".

## Licences of the sources

Read from each publisher's own page on 31 December 2026. The code in this repo is MIT.

| Terms | Sources (miners) |
|---|---|
| Public domain or CC0 | SEC EDGAR (7716, 7723, 7765), GLEIF (7723, 7765, 7780), CISA KEV (7762, 7763), abuse.ch Feodo Tracker and the Tor Project (7776), IPtoASN, PDDL 1.0 (7776), IANA's RDAP list (7777), Latvia's register, and the Colorado, Connecticut and Texas registers (7765) |
| CC BY 4.0, credited here | EU VIES (7723) and the EU sanctions list (7761): © European Union. Irish Companies Registration Office and the Estonian e-Business Register (7765). [BIN List Data](https://github.com/venelinkochev/bin-list-data) by Venelin Kochev (7780) |
| Open government licences | UK Sanctions List, [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) (7761). Corporations Canada, [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada); ACRA on data.gov.sg, [Singapore Open Data Licence](https://data.gov.sg/open-data-licence); Brønnøysund, NLOD 2.0; source: PRH, Finland (7765). AusTender, CC BY 3.0 AU (7116, 7723) |
| The publisher's own terms allow it | CVE records: © The MITRE Corporation (7762, 7763). EPSS scores by FIRST (7762). UK Companies House sets no rules on use (7765). CERT Polska, any use including commercial (7777). CINS Army, any use (7776). PhishTank, commercial use allowed (7777). Phishing.Database, MIT (7777). MetaMask's phishing list (7777) |
| Per record | OSV: each advisory keeps its origin's licence, and its number names the origin (7775, 7762) |
| Published for anyone to read, no reuse licence on the page | OFAC and UN sanctions lists (7761, 7723), NVD (7762, 7763), USAspending (7116), the registers of France, Czechia, Switzerland, Poland, Slovakia, Brazil, New York and Oregon (7765), Emerging Threats and blocklist.de (7776), OpenIBAN (7780), the providers' public status pages and Google Cloud's incident feed (7141, 7142, 7115). Answers state the facts and name or link the page |
| Open Database Licence | Open Food Facts product names, credited in every answer that uses one (7986) |
| Public domain, CC BY 4.0 or open government licence | US Bureau of Labor Statistics, Federal Reserve H.15, US Treasury and NHTSA, public domain (7984, 7985, 7986); World Bank open data and Eurostat, CC BY 4.0 (7985); UK Office for National Statistics and the Bank of England database, Open Government Licence (7984, 7985). New York Fed reference rates are used under its terms of use (7984, 7985) |
| The publisher allows reuse with credit | European Central Bank reference rates (7973), [CoinLore](https://www.coinlore.com/cryptocurrency-data-api), free for personal and commercial use (7977) |
| No outside source | the figures and documents in the question (7115, 7116, 7778, 7978) |

Sources whose terms rule out a paid service are not used by these miners: OpenPhish, Spamhaus, RIPEstat, the Federal Reserve's routing directory, and the status histories of AWS and Microsoft Azure.

## Price, speed and what it costs to serve

**Price.** A buyer pays $0.01 in USDC for an answer through Telegraph, and every receipt in the [MCP evidence](#through-the-telegraph-mcp) shows that amount. Called directly at its address, a miner answers free, with no key and no wallet.

**Speed.** On 1 January 2027 every example question on the [miners page](https://moneyowed.vercel.app/miners) was asked twice at the public address, from another network: 204 answers, 0 failed.

| Miner | | Answers | Median | Slowest |
|---|---|---|---|---|
| 7116 | Supplier links and orders | 8 | 142 ms | 1230 ms |
| 7141 | Provider record | 8 | 106 ms | 226 ms |
| 7142 | Outage history | 6 | 102 ms | 111 ms |
| 7115 | SLA terms | 6 | 111 ms | 120 ms |
| 7716 | SEC filings | 4 | 317 ms | 974 ms |
| 7723 | Supplier check | 6 | 274 ms | 1448 ms |
| 7761 | Sanctions check | 8 | 119 ms | 2580 ms |
| 7762 | Which flaw to fix first | 6 | 107 ms | 154 ms |
| 7763 | CVE record | 4 | 127 ms | 196 ms |
| 7764 | Email spoofing | 4 | 241 ms | 275 ms |
| 7765 | Company register | 4 | 1187 ms | 1224 ms |
| 7770 | DNS record | 4 | 248 ms | 280 ms |
| 7771 | Certificate check | 6 | 201 ms | 223 ms |
| 7775 | Security review | 6 | 302 ms | 347 ms |
| 7776 | IP reputation | 4 | 105 ms | 1942 ms |
| 7777 | Link check | 6 | 122 ms | 854 ms |
| 7778 | Invoice match | 8 | 116 ms | 195 ms |
| 7780 | Payment number | 6 | 125 ms | 135 ms |
| 7973 | Currency conversion | 6 | 103 ms | 2199 ms |
| 7974 | Wallet balance | 4 | 209 ms | 749 ms |
| 7975 | Delivery window | 6 | 107 ms | 117 ms |
| 7976 | Transfer check | 6 | 184 ms | 247 ms |
| 7977 | Company financials | 6 | 244 ms | 2188 ms |
| 7978 | Payment risk | 6 | 107 ms | 140 ms |
| 7979 | Transaction lookup | 6 | 187 ms | 474 ms |
| 7982 | Network fee | 6 | 157 ms | 227 ms |
| 7983 | Token supply | 6 | 285 ms | 403 ms |
| 7984 | Lending rate | 6 | 106 ms | 1305 ms |
| 7985 | Economic figures | 6 | 103 ms | 288 ms |
| 7986 | Product code | 6 | 108 ms | 636 ms |
| 7987 | Credit figures | 6 | 105 ms | 139 ms |
| 7988 | Card payment risk | 6 | 117 ms | 147 ms |
| 7989 | Travel claim | 6 | 143 ms | 260 ms |
| 7990 | Return window | 6 | 107 ms | 115 ms |
| 7991 | Ticket refund | 6 | 102 ms | 111 ms |

The slower ones wait on a live source: SEC EDGAR, a national register, a public blockchain node, or the certificate handshake with the site in question. Rerun it with `node scripts/answer-times.mjs`; the figures above are in [answer-times-1jan.json](../evidence/telegraph/answer-times-1jan.json).

**Serving.** All thirty-five run in one Node process on one small server, beside the site. It stayed under 500 MB of memory through the day of the measurement, with three clients asking every miner at once. No answer calls a language model and no source needs a paid key, so an answer costs no fee to anyone but the server's fixed rent: the price is the same for a one-line question and for a pasted invoice. Stored sources are refreshed on a schedule ([the table above](#where-each-miner-reads-its-facts)), so a burst of questions does not turn into a burst of requests to a publisher.

**Staying up.** The listening port is held by the system, not by the process, so a restart drops nothing: connections that arrive while the process is starting wait in the queue, and the old process finishes the answers it has under way before it leaves. Measured on 31 December 2026 at the public address: 160 requests over 16 seconds with a restart in the middle, 160 answered with HTTP 200, the slowest in 2.0 s. The process is restarted by the system if it stops. Every ten minutes each of the thirty-five miners is asked one question through the registered address, by a timer on the server that hosts them, and the status and the time are kept for 30 days: **[the check log](https://moneyowed.vercel.app/checks)** shows every check and every miss, and [/checks.json](https://moneyowed.vercel.app/checks.json) gives the same as JSON ([src/unitchecks.js](../src/unitchecks.js), [scripts/unit-check.mjs](../scripts/unit-check.mjs)).

## Entry tests

Telegraph asks a new miner up to five questions and needs three good answers. **Twenty-three have passed:** 7116, 7141, 7142, 7716, 7761, 7762, 7763, 7764, 7765, 7770, 7771, 7775, 7777, 7778 and 7780, and, on 1 January 2027, 7973, 7974, 7975, 7976, 7977, 7979, 7982 and 7985. Telegraph switched on all fourteen payment miners on 1 January 2027 at 18:54 UTC, and with 7776 thirty-two are active on its node. Eight of the fourteen had passed the test by then. 7978, 7986, 7987 and 7988 were switched on before they were tested. 7983 and 7984 had got 2 and 1 of 5 at 18:31, on questions about old blocks and past rates; both learned to read them and were sent again before they were switched on. 7115 and 7723 are active as well. 7776 was sent again on 1 January 2027 after its answers were improved, and has been active since 19:20 UTC. 7989, 7990 and 7991 were registered that evening and switched on at 19:33 UTC, so all thirty-five are active. When a definition is improved, the same registration is updated and the transaction is kept as `update_tx` in its record.
