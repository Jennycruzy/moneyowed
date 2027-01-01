# Currency conversion

What an amount is in another currency at the European Central Bank's reference rate, for the latest day or any working day since 1999; a rate or bank margin stated in the question is worked out and held against the published one.

Miner **7973** on [Telegraph](https://telegraphprotocol.com), serving `CURRENCY_EXCHANGE_CONVERT`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/currency --data-urlencode "question=How much is 100 US dollars in EUR right now?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**How much is 100 US dollars in EUR right now?**

> USD 100.00 = EUR 94.47, at the ECB reference rate of 31 December 2026, the latest published: 1 USD = 0.944733 EUR. A bank or card will use its own rate, usually a little worse. Source: European Central Bank euro foreign exchange reference rates, read now.

[Ask it again](https://moneyowed.vercel.app/miner/currency?question=How%20much%20is%20100%20US%20dollars%20in%20EUR%20right%20now%3F)

**Is 1 USD = 0.80 EUR a good rate for 10,000 USD?**

> USD 10,000.00 = EUR 8,000.00 at the rate given (1 USD = 0.8 EUR): 10000 × 0.8 = 8000.00. That is 15.32% less than the ECB reference rate of 31 December 2026 gives (EUR 9,447.33), a difference of EUR 1,447.33, so it is a poor rate for someone selling USD.

[Ask it again](https://moneyowed.vercel.app/miner/currency?question=Is%201%20USD%20%3D%200.80%20EUR%20a%20good%20rate%20for%2010%2C000%20USD%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 103 ms, slowest 2199 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: European Central Bank reference rates, read live

## Files

- [Definition](../../miner/moneyowed-currency-conversion.yaml) and [registration record](../../miner/registration-currency-conversion.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
