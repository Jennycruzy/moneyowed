# Company financials

A company's filed figures from the SEC beside a year earlier, with margins, ratios and the warning signs a buyer looks for; figures written in the question are worked out as they stand; market cap, volume and supply for a crypto asset.

Miner **7977** on [Telegraph](https://telegraphprotocol.com), serving `FINANCIAL_DATA_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/financials --data-urlencode "question=Is Tesla financially healthy?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is Tesla financially healthy?**

> NO WARNING SIGN IN THESE FIGURES: it makes a profit, its operations bring in cash, and it covers its near bills. Tesla, Inc. (TSLA), fiscal 2025, the year that ended on 31 December 2025: revenue USD 94.83 billion (−2.9% on a year before, USD 97.69 billion); net income USD 3.79 billion (−46.5% on a year before, USD 7.09 billion); operating cash flow USD 14.75 billion (−1.2% on a year before, USD 14.92 billion); cash and equivalents USD 16.51 billion; total liabilities USD 54.94 billion; shareholders' equity USD 82.14 billion. Worked out from these: current ratio 2.16 (68.64 billion ÷ 31.71 billion); net margin 4.0%; liabilities to equity 0.67. From its 10-K filed on 29 January 2026, read now from the SEC's data: https://www.sec.gov/Archives/edgar/data/1318605/000162828026003952/. This is how it stood at that date, not a forecast or a credit rating.

[Ask it again](https://moneyowed.vercel.app/miner/financials?question=Is%20Tesla%20financially%20healthy%3F)

**What was Microsoft's revenue in fiscal 2025?**

> MICROSOFT CORP (MSFT), fiscal 2025, the year that ended on 30 June 2025: revenue USD 281.72 billion (+14.9% on a year before, USD 245.12 billion). From its 10-K filed on 29 July 2026, read now from the SEC's data: https://www.sec.gov/Archives/edgar/data/789019/000119312526323660/.

[Ask it again](https://moneyowed.vercel.app/miner/financials?question=What%20was%20Microsoft's%20revenue%20in%20fiscal%202025%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 244 ms, slowest 2188 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: SEC company data, and CoinLore for crypto assets, read live

## Files

- [Definition](../../miner/moneyowed-company-financials.yaml) and [registration record](../../miner/registration-company-financials.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
