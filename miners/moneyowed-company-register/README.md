# Company register

A company's official record from its own country's register: name, number, status, address and directors.

Miner **7765** on [Telegraph](https://telegraphprotocol.com), serving `CORPORATE_REGISTRY_LOOKUP_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/registry --data-urlencode "question=Look up Equinor ASA in Norway: status, number and directors"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Look up Equinor ASA in Norway: status, number and directors**

> EQUINOR ASA: ACTIVE (register status: registered). Registration number 923609016, jurisdiction Norway, type Allmennaksjeselskap, code ASA. Founded or registered 18 September 1972. Registered address: Forusbeen 50, 4035 STAVANGER, Norge. Officers: Anders Opedal (chief executive), Jarle Kjell Roth (chair), Haakon Stephen Bruun-Hanssen (board member), Fernanda Lopes Larsen (board member), Hilde Møllerstad (board member), Frank Gundersen (board member), Geir Leon Vadheim (board member), Anne Drinkwater (board member), Mikael Roland Karlsson (board member), Dawn Summers (board member), Hans Einar Haldorsen (deputy member), Anette Heggholmen (deputy member), Terje Werner Hansen (deputy member). Former names: Den norske stats oljeselskap a.s, STATOIL ASA, STATOILHYDRO ASA. Municipality 1103 STAVANGER. LEI OW6OFBNCKXC4US5C7523. Source: Brønnøysund register (Norway), read now; LEI register (GLEIF), https://virksomhet.brreg.no/en/oppslag/enheter/923609016.

[Ask it again](https://moneyowed.vercel.app/miner/registry?question=Look%20up%20Equinor%20ASA%20in%20Norway%3A%20status%2C%20number%20and%20directors)

**Does company number 09740322 belong to Acme Widgets Ltd?**

> MISMATCH: number 09740322 belongs to BARCLAYS BANK UK PLC, not Acme Widgets Ltd. BARCLAYS BANK UK PLC: ACTIVE. Registration number 09740322, jurisdiction United Kingdom, type Public Limited Company. Incorporated 19 August 2015. Registered address: 1 CHURCHILL PLACE, LONDON, ENGLAND, E14 5HP. Former name: BARCLAYS UK AND EUROPE PLC (until 2017-06-15). Business: 64191, Banks, last accounts to 2025-12-31, next accounts due 2027-06-30. LEI 213800UUGANOMFJ9X769. Source: Companies House (UK), register file of 2026-12-29; LEI register (GLEIF), https://find-and-update.company-information.service.gov.uk/company/09740322.

[Ask it again](https://moneyowed.vercel.app/miner/registry?question=Does%20company%20number%2009740322%20belong%20to%20Acme%20Widgets%20Ltd%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 17th of 42 on CORPORATE_REGISTRY_LOOKUP_GENERAL, mean score 0.4184 over 12 scored rounds, best round 0.5944 in round 329.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 1187 ms, slowest 1224 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: fourteen national registers, five US states and the LEI register

## Files

- [Definition](../../miner/moneyowed-company-register.yaml) and [registration record](../../miner/registration-company-register.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
