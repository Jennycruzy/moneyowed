# Sanctions check

Whether a person, company, ship or crypto wallet is on the US, EU, UN or UK sanctions lists.

Miner **7761** on [Telegraph](https://telegraphprotocol.com), serving `SANCTIONS_SCREENING_MATCH_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/sanctions --data-urlencode "question=Screen Sovcomflot"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Screen Sovcomflot**

> MATCH: Sovcomflot is the listed name of JOINT STOCK COMPANY SOVCOMFLOT on the US OFAC SDN list (entry 34741, UKRAINE-EO13662, RUSSIA-EO14024); PUBLIC JOINT STOCK COMPANY SOVCOMFLOT on the UK Sanctions List (entry RUS1097, Russia, listed 24 March 2022); JSC SOVCOMFLOT on the EU consolidated list (entry EU.11824.28, UKR, listed 24 June 2024). Name score 1.00. Listed on: US OFAC SDN, EU consolidated, UK. Not found on: UN Security Council. Lists checked: US OFAC (SDN and non-SDN), EU consolidated, UN Security Council, UK, read 1 January 2027.

[Ask it again](https://moneyowed.vercel.app/miner/sanctions?question=Screen%20Sovcomflot)

**Screen Sergei Lavrov, DOB 5 May 1991, Latvia**

> NO CONFIRMED MATCH, likely a false positive: Sergei Lavrov shares the name of Sergei Viktorovich Lavrov on the UK Sanctions List (entry RUS0252, Russia, listed 25 February 2022), matched on the listed alias Sergei Lavrov, but it differs: birth date 1991-05-05 against 1950-03-21 on the list. Record why it was cleared. Lists checked: US OFAC (SDN and non-SDN), EU consolidated, UN Security Council, UK, read 1 January 2027.

[Ask it again](https://moneyowed.vercel.app/miner/sanctions?question=Screen%20Sergei%20Lavrov%2C%20DOB%205%20May%201991%2C%20Latvia)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 13th of 48 on SANCTIONS_SCREENING_MATCH_GENERAL, mean score 0.4391 over 12 scored rounds, best round 0.6448 in round 318.
- Availability: active on Telegraph's node. 8 timed answers at the public address on 1 Jan 2027: 0 failed, median 119 ms, slowest 2580 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: US OFAC, EU consolidated, UN Security Council and UK lists, read daily

## Files

- [Definition](../../miner/moneyowed-sanctions-check.yaml) and [registration record](../../miner/registration-sanctions-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
