# Provider record

Whether a cloud or SaaS provider was itself reporting an incident at a stated time, in a stated region.

Miner **7141** on [Telegraph](https://telegraphprotocol.com), serving `SERVER_UPTIME_MONITOR_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/provider --data-urlencode "question=Was Google Cloud reporting an incident in London on 20 October 2026 at 9am London time?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Was Google Cloud reporting an incident in London on 20 October 2026 at 9am London time?**

> Google Cloud published 1 incident for London (europe-west2) covering 20 Oct 2026 08:00 UTC: "Multiple services were experiencing issues in the europe-west2 region." (AlloyDB for PostgreSQL, Apigee and 36 more), 20 Oct 2026 06:00 UTC to 20 Oct 2026 12:08 UTC, impact "medium". This is Google Cloud's own published record, not an independent measurement. A provider incident at the same time is not, by itself, evidence that it caused another organisation's incident. The time was given in London time (read as UTC+1).

[Ask it again](https://moneyowed.vercel.app/miner/provider?question=Was%20Google%20Cloud%20reporting%20an%20incident%20in%20London%20on%2020%20October%202026%20at%209am%20London%20time%3F)

**Is GitHub reporting an incident right now?**

> GitHub published no incident covering now (GitHub's status page read 1 Jan 2027 22:22 UTC). The record held runs from 1 Oct 2025 00:00 UTC to 1 Jan 2027 22:22 UTC. No published incident is not proof the service worked for every customer.

[Ask it again](https://moneyowed.vercel.app/miner/provider?question=Is%20GitHub%20reporting%20an%20incident%20right%20now%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 1st of 19 on SERVER_UPTIME_MONITOR_GENERAL, mean score 0.456 over 12 scored rounds, best round 0.9955 in round 326.
- Availability: active on Telegraph's node. 8 timed answers at the public address on 1 Jan 2027: 0 failed, median 106 ms, slowest 226 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the Google Cloud incident feed and 25 public status pages

## Files

- [Definition](../../miner/moneyowed-provider-record.yaml) and [registration record](../../miner/registration-provider-record.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
