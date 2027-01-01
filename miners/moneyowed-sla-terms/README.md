# SLA terms

Whether a service met its SLA, from the terms and figures stated in the question, for any service.

Miner **7115** on [Telegraph](https://telegraphprotocol.com), serving `SLA_COMPLIANCE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/sla-terms --data-urlencode "question=SLA: 99.9% uptime over a 30-day month. It was down 50 minutes. Met?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**SLA: 99.9% uptime over a 30-day month. It was down 50 minutes. Met?**

> SLA NOT MET: the service over a 30-day month delivered 99.8843% uptime against a 99.9% target.

[Ask it again](https://moneyowed.vercel.app/miner/sla-terms?question=SLA%3A%2099.9%25%20uptime%20over%20a%2030-day%20month.%20It%20was%20down%2050%20minutes.%20Met%3F)

**SLA: 98% of tickets answered on time. 360 tickets, 7 answered late, 13 never answered. Met?**

> SLA NOT MET: 340 of 360 were answered on time (360 less 7 late and 13 never answered), which is 94.4444% against a 98% target. A ticket nobody answered was not answered on time, so it is counted as missed.

[Ask it again](https://moneyowed.vercel.app/miner/sla-terms?question=SLA%3A%2098%25%20of%20tickets%20answered%20on%20time.%20360%20tickets%2C%207%20answered%20late%2C%2013%20never%20answered.%20Met%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 2nd of 26 on SLA_COMPLIANCE_GENERAL, mean score 0.3451 over 12 scored rounds, best round 0.996 in round 326.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 111 ms, slowest 120 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the question itself; every figure is worked out in code

## Files

- [Definition](../../miner/moneyowed-sla-terms.yaml) and [registration record](../../miner/registration-terms.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
