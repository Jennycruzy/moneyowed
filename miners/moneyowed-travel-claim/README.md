# Travel claim

Whether a US airport or a New York, London, Boston or Chicago line is disrupted now, from the operators' own feeds, and what an airline owes for a late, cancelled or overbooked flight, worked out from the route, the delay and the notice under EU, UK and US rules.

Miner **7989** on [Telegraph](https://telegraphprotocol.com), serving `TRAVEL_DISRUPTION_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/travel-claim --data-urlencode "question=My flight from Paris to New York arrived 5 hours late because of a technical fault. What am I owed?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**My flight from Paris to New York arrived 5 hours late because of a technical fault. What am I owed?**

> YES, EUR 600 PER PASSENGER IS OWED (CDG to JFK, 5,834 km in a straight line). It arrived 5 hours late, and the limit is 3 hours; the distance band over 3,500 km gives EUR 600. Technical fault is normally the airline's own responsibility, not an excuse. Food, drink and, if needed, a hotel are owed in every case while you wait. Claim from the airline that flew. Rule: EU261 (Regulation 261/2004).

[Ask it again](https://moneyowed.vercel.app/miner/travel-claim?question=My%20flight%20from%20Paris%20to%20New%20York%20arrived%205%20hours%20late%20because%20of%20a%20technical%20fault.%20What%20am%20I%20owed%3F)

**Is there a ground stop or delay at JFK right now?**

> NO DISRUPTION REPORTED AT JFK (John F. Kennedy International Airport): the FAA lists no ground stop, ground delay programme, arrival or departure delay of 15 minutes or more, and no closure for airline flights there. A single flight can still be late. Source: the US FAA's public status feed, updated Fri Jan 1 22:22:01 2027 GMT.

[Ask it again](https://moneyowed.vercel.app/miner/travel-claim?question=Is%20there%20a%20ground%20stop%20or%20delay%20at%20JFK%20right%20now%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 143 ms, slowest 260 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the FAA, MTA, TfL, MBTA and CTA status feeds; the EU, UK and US passenger rules

## Files

- [Definition](../../miner/moneyowed-travel-claim.yaml) and [registration record](../../miner/registration-travel-claim.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
