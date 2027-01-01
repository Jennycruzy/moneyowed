# Outage history

How long a provider's past incidents lasted: the count, the median, the longest, and how many ran past an hour, a day or a week.

Miner **7142** on [Telegraph](https://telegraphprotocol.com), serving `API_HEALTH_CHECK_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/outages --data-urlencode "question=How long did past Google Cloud incidents in us-central1 last?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**How long did past Google Cloud incidents in us-central1 last?**

> Google Cloud published 3 closed incidents for us-central1 between 27 Feb 2026 and 1 Jan 2027. Half ended within 4 h 10 min (the median) (fewer than 10 incidents, so no 90th percentile is given); the shortest ran 1 h 58 min and the longest 1 d 6 h ("Google Cloud Storage (GCS) customers experienced elevated latencies and error rates when performing upload or write operations.", from 8 Oct 2026 11:00 UTC). Of the 3, 1 ran past 24 hours, none past 7 days, none past 30 days. These are lengths of past published incidents, a historical frequency, not a forecast. Length is measured from the begin time to the end time Google states. Also: 2 global incidents not tied to any region are kept apart (median 10 d 20 h).

[Ask it again](https://moneyowed.vercel.app/miner/outages?question=How%20long%20did%20past%20Google%20Cloud%20incidents%20in%20us-central1%20last%3F)

**How long do Xero incidents usually last?**

> Xero published 85 closed incidents between 1 Nov 2025 and 1 Jan 2027. Half ended within 1 h 29 min (the median), 9 in 10 ended within 16 h 35 min; the shortest ran 7 min and the longest 8 d 6 h ("Global: Resolved – Platform stable, Post Incident Summary to follow", from 7 May 2026 02:20 UTC). Of the 85, 5 ran past 24 hours, 1 past 7 days, none past 30 days. Of these, 36 were marked by Xero as an outage: median 1 h 5 min, longest 8 d 6 h. These are lengths of past published incidents, a historical frequency, not a forecast. Length is measured from the start time the provider states to the time it marked the incident resolved. Also: 10 incidents were posted after the fact with no length and are left out.

[Ask it again](https://moneyowed.vercel.app/miner/outages?question=How%20long%20do%20Xero%20incidents%20usually%20last%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 1st of 17 on API_HEALTH_CHECK_GENERAL, mean score 0.3606 over 12 scored rounds, best round 0.9771 in round 323.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 102 ms, slowest 111 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the same status histories, back to October 2025 or earlier

## Files

- [Definition](../../miner/moneyowed-outage-history.yaml) and [registration record](../../miner/registration-outage-history.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
