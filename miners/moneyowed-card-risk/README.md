# Card payment risk

How risky one payment is to accept: fast repeated attempts, failed address or code checks, countries that do not agree, easy-to-resell goods and a new buyer count against it; 3-D Secure and a clean record count for it. A shop's chargeback rate is worked out too.

Miner **7988** on [Telegraph](https://telegraphprotocol.com), serving `TRANSACTION_RISK_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/card-risk --data-urlencode "question=Score the chargeback risk of a \$2,400 electronics purchase on a card that made 6 attempts in 10 minutes."
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Score the chargeback risk of a $2,400 electronics purchase on a card that made 6 attempts in 10 minutes.**

> HIGH RISK (57 of 100) in accepting this card payment. Signs, heaviest first: 6 attempts in 10 minutes; goods that are easy to resell; a large amount. Do not ship yet: ask for 3-D Secure or hold it for a person to review, and confirm with the customer through details you already have. If it is charged back, the loss is the full 2,400 plus the goods and a fee. The score comes from fixed points for each sign and is a guide for the decision, not a measured probability.

[Ask it again](https://moneyowed.vercel.app/miner/card-risk?question=Score%20the%20chargeback%20risk%20of%20a%20%242%2C400%20electronics%20purchase%20on%20a%20card%20that%20made%206%20attempts%20in%2010%20minutes.)

**We had 180 chargebacks on 9,000 transactions this month. Is our rate too high?**

> THE CHARGEBACK RATE IS 2.00%: 180 ÷ 9,000. That is over 1.5%, where Mastercard's excessive chargeback programme starts (with at least 100 chargebacks in the month), and card schemes can fine the shop's bank. Visa and Mastercard count months and cases in their own ways and change their lines, so ask your processor for its present figure.

[Ask it again](https://moneyowed.vercel.app/miner/card-risk?question=We%20had%20180%20chargebacks%20on%209%2C000%20transactions%20this%20month.%20Is%20our%20rate%20too%20high%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 117 ms, slowest 147 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the facts in the question, by fixed points for each sign

## Files

- [Definition](../../miner/moneyowed-card-risk.yaml) and [registration record](../../miner/registration-card-risk.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
