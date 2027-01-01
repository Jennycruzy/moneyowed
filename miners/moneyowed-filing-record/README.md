# SEC filings

Whether a company has made a stated SEC filing, when it was accepted, and what it reported.

Miner **7716** on [Telegraph](https://telegraphprotocol.com), serving `REGULATORY_FILING_MONITOR_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/filings --data-urlencode "question=Which companies disclosed a material cybersecurity incident in the last 60 days?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Which companies disclosed a material cybersecurity incident in the last 60 days?**

> 3 8-K filings by 3 companies reported item 1.05 (material cybersecurity incident) between 2 November 2026 and 1 January 2027. Newest: Alphabet Inc. (GOOG, GOOGL, GOOGM, GOOGN), 29 December 2026; INTERNATIONAL BANCSHARES CORP (IBOC), 8 December 2026; AGCO CORP /DE (AGCO), 7 December 2026. Item 1.05 covers only incidents a company judged material; one reported under item 8.01 is not counted here. Source: SEC EDGAR search.

[Ask it again](https://moneyowed.vercel.app/miner/filings?question=Which%20companies%20disclosed%20a%20material%20cybersecurity%20incident%20in%20the%20last%2060%20days%3F)

**Has Tesla filed its latest 10-Q, when was it accepted, and what did it disclose about margins?**

> Yes: Tesla, Inc. (TSLA) filed its 10-Q for the quarter ended 30 September 2026 (fiscal Q3 2026) on 22 October 2026, accepted by EDGAR on 21 October 2026, 20:12 EDT (00:12 UTC); filings accepted after 17:30 Eastern carry the next business day as their filing date. It reported revenue USD 28.05 billion against USD 28.09 billion a year earlier; gross profit USD 5.49 billion, a gross margin of 19.6% against 18.0% a year earlier; operating income USD 718 million, an operating margin of 2.6% against 5.8% a year earlier.

[Ask it again](https://moneyowed.vercel.app/miner/filings?question=Has%20Tesla%20filed%20its%20latest%2010-Q%2C%20when%20was%20it%20accepted%2C%20and%20what%20did%20it%20disclose%20about%20margins%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 1st of 39 on REGULATORY_FILING_MONITOR_GENERAL, mean score 0.456 over 12 scored rounds, best round 1 in round 319.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 317 ms, slowest 974 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: SEC EDGAR

## Files

- [Definition](../../miner/moneyowed-filing-record.yaml) and [registration record](../../miner/registration-filing-record.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
