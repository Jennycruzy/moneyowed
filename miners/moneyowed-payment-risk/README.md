# Payment risk

How likely a payment request or card order is a fraud, by fixed rules over the signs told in the question and the checks already made, with a score, a level and the next step. An amount or a name alone is never judged.

Miner **7978** on [Telegraph](https://telegraphprotocol.com), serving `FRAUD_RISK_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/payment-risk --data-urlencode "question=Our supplier emailed new bank details and asks us to pay \$48,000 today. Is it fraud?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Our supplier emailed new bank details and asks us to pay $48,000 today. Is it fraud?**

> HIGH RISK of fraud (73 of 100). Signs: the bank details changed or are new; it is pushed as urgent. Do not pay. Call the supplier on a number you already had, not one from the message, and read the bank details back. Have a second person approve, and report the message to your IT or fraud team. Judged by fixed rules on what the question tells; it is a reason to check, not proof against anyone.

[Ask it again](https://moneyowed.vercel.app/miner/payment-risk?question=Our%20supplier%20emailed%20new%20bank%20details%20and%20asks%20us%20to%20pay%20%2448%2C000%20today.%20Is%20it%20fraud%3F)

**Supplier changed bank account. We called them on the number on file and they confirmed. Name matches.**

> LOW RISK of fraud (3 of 100). Signs: the bank details changed or are new. In its favour: the change or request was confirmed by phone on a number already on file; the name on the account matches the supplier. Pay it through the normal steps: the order, the receipt and a second approval. Check again if the bank details ever change. Judged by fixed rules on what the question tells; it is a reason to check, not proof against anyone.

[Ask it again](https://moneyowed.vercel.app/miner/payment-risk?question=Supplier%20changed%20bank%20account.%20We%20called%20them%20on%20the%20number%20on%20file%20and%20they%20confirmed.%20Name%20matches.)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 107 ms, slowest 140 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the facts in the question, weighed by fixed rules in code

## Files

- [Definition](../../miner/moneyowed-payment-risk.yaml) and [registration record](../../miner/registration-payment-risk.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
