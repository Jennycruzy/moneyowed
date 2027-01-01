# Return window

Whether a purchase can still go back, the last day, and what comes back after fees, from the policy and dates in the question. The windows of Amazon, Apple, IKEA US and Zappos were read on their own pages; seven others are given as reported and marked as not confirmed.

Miner **7990** on [Telegraph](https://telegraphprotocol.com), serving `RETURN_POLICY_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/return-window --data-urlencode "question=Returns are accepted within 30 days of delivery with a 15% restocking fee on opened items. It was delivered on 10 December 2026, I opened it and paid \$200. What do I get back?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Returns are accepted within 30 days of delivery with a 15% restocking fee on opened items. It was delivered on 10 December 2026, I opened it and paid $200. What do I get back?**

> THE LAST DAY TO RETURN IT IS Saturday 9 January 2027. The window is 30 days, counted from Thursday 10 December 2026. USD 170.00 comes back: USD 200.00 less a 15% restocking fee (USD 30.00). Source: the policy in the question.

[Ask it again](https://moneyowed.vercel.app/miner/return-window?question=Returns%20are%20accepted%20within%2030%20days%20of%20delivery%20with%20a%2015%25%20restocking%20fee%20on%20opened%20items.%20It%20was%20delivered%20on%2010%20December%202026%2C%20I%20opened%20it%20and%20paid%20%24200.%20What%20do%20I%20get%20back%3F)

**I bought a lamp at IKEA 200 days ago and opened it. Can I return it?**

> NO, THE RETURN WINDOW HAS CLOSED: 200 days have passed and the window is 180 days, so it is 20 days over (at IKEA US for opened products). Ask for store credit; the shop may give it but does not have to. Source: IKEA US's own returns page, read 1 January 2027.

[Ask it again](https://moneyowed.vercel.app/miner/return-window?question=I%20bought%20a%20lamp%20at%20IKEA%20200%20days%20ago%20and%20opened%20it.%20Can%20I%20return%20it%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 107 ms, slowest 115 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the policy in the question, and the published windows of eleven shops

## Files

- [Definition](../../miner/moneyowed-return-window.yaml) and [registration record](../../miner/registration-return-window.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
