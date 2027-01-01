# Lending rate

What a late invoice owes in interest by UK or EU law, what a loan or an early-payment discount costs, and the published rates behind them: SOFR, federal funds, US prime, Treasury yields, the ECB and the Bank of England.

Miner **7984** on [Telegraph](https://telegraphprotocol.com), serving `LOAN_INTEREST_RATE_QUOTE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/lending-rate --data-urlencode "question=A UK customer is 45 days late on a £12,000 invoice. How much statutory interest can I charge?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**A UK customer is 45 days late on a £12,000 invoice. How much statutory interest can I charge?**

> GBP 173.84 OF INTEREST IS DUE, PLUS GBP 100 OF FIXED COMPENSATION: GBP 12,000.00 × 11.75% × 45 days ÷ 365. In all GBP 12,273.84, or GBP 3.86 more for each day. The rate is 3.75%, the Bank of England base rate in force on 30 June 2026, plus 8 points, under the Late Payment of Commercial Debts (Interest) Act 1998. It applies between businesses when the contract sets no other substantial rate. Fixed compensation is £40 under £1,000, £70 under £10,000 and £100 from there. Days are counted back from today.

[Ask it again](https://moneyowed.vercel.app/miner/lending-rate?question=A%20UK%20customer%20is%2045%20days%20late%20on%20a%20%C2%A312%2C000%20invoice.%20How%20much%20statutory%20interest%20can%20I%20charge%3F)

**Supplier offers 2/10 net 30. What annual rate is that?**

> NOT TAKING THE DISCOUNT COSTS 37.2% A YEAR (44.6% with compounding): 2 ÷ 98 × 365 ÷ 20 days. Paying on day 10 instead of day 30 saves 2%, so take it if you can borrow for less than that. Worked out from the figures in the question.

[Ask it again](https://moneyowed.vercel.app/miner/lending-rate?question=Supplier%20offers%202%2F10%20net%2030.%20What%20annual%20rate%20is%20that%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 106 ms, slowest 1305 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the New York Fed, the Federal Reserve, the ECB and the Bank of England, read live

## Files

- [Definition](../../miner/moneyowed-lending-rate.yaml) and [registration record](../../miner/registration-lending-rate.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
