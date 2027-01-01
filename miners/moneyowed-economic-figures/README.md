# Economic figures

A country's published inflation, unemployment, GDP, debt, trade and policy rate, each with its month or year and publisher. Price clauses, real rates and index changes are worked out.

Miner **7985** on [Telegraph](https://telegraphprotocol.com), serving `MACRO_ECONOMIC_INDICATOR_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/economy --data-urlencode "question=What was the latest US CPI year-over-year print?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**What was the latest US CPI year-over-year print?**

> Consumer price inflation in the United States, November 2026: 3.7% over the year, -0.1% over the month (index 336.04 against 324.122). Source: US Bureau of Labor Statistics.

[Ask it again](https://moneyowed.vercel.app/miner/economy?question=What%20was%20the%20latest%20US%20CPI%20year-over-year%20print%3F)

**My US supplier wants 9% more because of inflation. Is that justified?**

> 9% IS 5.3 POINTS MORE THAN CONSUMER PRICE INFLATION, so prices in general explain only 3.7% of it; ask what makes up the rest. Consumer price inflation in the United States, November 2026: 3.7% over the year, -0.1% over the month (index 336.04 against 324.122). Source: US Bureau of Labor Statistics.

[Ask it again](https://moneyowed.vercel.app/miner/economy?question=My%20US%20supplier%20wants%209%25%20more%20because%20of%20inflation.%20Is%20that%20justified%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 103 ms, slowest 288 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the US BLS, UK ONS, Eurostat, the World Bank and the central banks

## Files

- [Definition](../../miner/moneyowed-economic-figures.yaml) and [registration record](../../miner/registration-economic-figures.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
