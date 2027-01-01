# Delivery window

When a delivery is due and whether it was late: business days, promised dates, time slots, cut-off times and late charges from the question, and the published range of UPS, FedEx, USPS, Royal Mail and DHL services.

Miner **7975** on [Telegraph](https://telegraphprotocol.com), serving `DELIVERY_WINDOW_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/delivery --data-urlencode "question=Order placed Tuesday 15 December 2026, delivery promised in 2 to 3 business days. What is the latest date it should arrive?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Order placed Tuesday 15 December 2026, delivery promised in 2 to 3 business days. What is the latest date it should arrive?**

> BETWEEN THURSDAY 17 DECEMBER 2026 AND FRIDAY 18 DECEMBER 2026 at the latest: 2 to 3 business days after Tuesday 15 December 2026, counting Monday to Friday. Public holidays are not taken out; each one in that time moves the date by a business day. Worked out from the dates and terms in the question; no carrier was asked.

[Ask it again](https://moneyowed.vercel.app/miner/delivery?question=Order%20placed%20Tuesday%2015%20December%202026%2C%20delivery%20promised%20in%202%20to%203%20business%20days.%20What%20is%20the%20latest%20date%20it%20should%20arrive%3F)

**Promised by 10 November 2026, delivered 17 November 2026. Contract: 1% of the order value per day late, capped at 5%. Order value EUR 20,000. What penalty?**

> LATE: it arrived on Tuesday 17 November 2026, 7 days after the last day, Tuesday 10 November 2026 (5 business days). The last day is the date promised. Late charge: 7 days × 1% = 7%, cut to the cap of 5%, which is EUR 1,000.00 on EUR 20,000.00. Worked out from the dates and terms in the question; no carrier was asked.

[Ask it again](https://moneyowed.vercel.app/miner/delivery?question=Promised%20by%2010%20November%202026%2C%20delivered%2017%20November%202026.%20Contract%3A%201%25%20of%20the%20order%20value%20per%20day%20late%2C%20capped%20at%205%25.%20Order%20value%20EUR%2020%2C000.%20What%20penalty%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 107 ms, slowest 117 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the dates in the question and the carriers' published service times

## Files

- [Definition](../../miner/moneyowed-delivery-window.yaml) and [registration record](../../miner/registration-delivery-window.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
