# Credit figures

A credit score held against its published scale and band (FICO, VantageScore, UK bureaus, D&B PAYDEX), and debt-to-income or credit use worked out from the amounts. Nobody's credit file is read.

Miner **7987** on [Telegraph](https://telegraphprotocol.com), serving `CREDIT_SCORE_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/credit-figures --data-urlencode "question=Is a FICO score of 720 good?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is a FICO score of 720 good?**

> 720 IS GOOD on the FICO Score 8 and 9 scale, 300 to 850. That band runs from 670 to 739; the next, very good, starts at 740, 20 points up. Lenders set their own limits, so a band is a guide and not an approval. Worked out from the figures in the question; no credit file was read.

[Ask it again](https://moneyowed.vercel.app/miner/credit-figures?question=Is%20a%20FICO%20score%20of%20720%20good%3F)

**PAYDEX of 78 for a customer, should I give net 30?**

> 78 IS MEDIUM RISK: PAYS LATE BY SOME DAYS on the D&B PAYDEX scale, 1 to 100. That band runs from 50 to 79; the next, low risk: pays on time or early, starts at 80, 2 points up. Lenders set their own limits, so a band is a guide and not an approval. Worked out from the figures in the question; no credit file was read.

[Ask it again](https://moneyowed.vercel.app/miner/credit-figures?question=PAYDEX%20of%2078%20for%20a%20customer%2C%20should%20I%20give%20net%2030%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 105 ms, slowest 139 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the published score scales, and the figures in the question

## Files

- [Definition](../../miner/moneyowed-credit-figures.yaml) and [registration record](../../miner/registration-credit-figures.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
