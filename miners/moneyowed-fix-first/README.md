# Which flaw to fix first

Which vulnerability to fix first, weighed on severity, known exploitation and where each system sits.

Miner **7762** on [Telegraph](https://telegraphprotocol.com), serving `VULNERABILITY_TRIAGE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/triage --data-urlencode "question=CVE-2024-3094 on an internal build server and CVE-2023-34362 on an internet-facing file transfer host: what do we patch first?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**CVE-2024-3094 on an internal build server and CVE-2023-34362 on an internet-facing file transfer host: what do we patch first?**

> FIRST: CVE-2023-34362. Order: 1. CVE-2023-34362, Progress MOVEit Transfer: CVSS 9.8 critical (NVD); exploited in the wild: in CISA KEV since 2023-06-02, used by ransomware; EPSS 99.9%; internet-facing → fix now. 2. CVE-2024-3094, Malicious code was discovered in the upstream tarballs of xz, starting with version…: CVSS 10.0 critical (NVD); not in CISA KEV; EPSS 90.9%; internal only → fix this week. CVE-2023-34362 goes before CVE-2024-3094 although its CVSS is lower, because it is already being exploited. Rule: known exploitation weighs most, then exposure, asset value, EPSS and CVSS. Read 2027-01-01: NVD for CVSS, CISA KEV (catalogue of 2026-12-31), FIRST EPSS.

[Ask it again](https://moneyowed.vercel.app/miner/triage?question=CVE-2024-3094%20on%20an%20internal%20build%20server%20and%20CVE-2023-34362%20on%20an%20internet-facing%20file%20transfer%20host%3A%20what%20do%20we%20patch%20first%3F)

**We can only patch two this week: Log4Shell, Heartbleed, Spring4Shell, PrintNightmare. Which two?**

> FIRST: CVE-2021-44228 (Log4Shell). Order: 1. CVE-2021-44228 (Log4Shell), Apache Log4j2: CVSS 10.0 critical (NVD); exploited in the wild: in CISA KEV since 2021-12-10, used by ransomware; EPSS over 99.9% → fix now. 2. CVE-2022-22965 (Spring4Shell), VMware Spring Framework: CVSS 9.8 critical (NVD); exploited in the wild: in CISA KEV since 2022-04-04; EPSS 99.6% → fix now. 3. CVE-2021-34527 (PrintNightmare), Microsoft Windows: CVSS 8.8 high (NVD); exploited in the wild: in CISA KEV since 2021-11-03, used by ransomware; EPSS 99.8% → fix now. 4. CVE-2014-0160 (Heartbleed), OpenSSL OpenSSL: CVSS 7.5 high (NVD); exploited in the wild: in CISA KEV since 2022-05-04; EPSS over 99.9% → fix now. If only 2 can be done now: CVE-2021-44228 (Log4Shell), CVE-2022-22965 (Spring4Shell). The question does not say what each one sits on: an internal or unused system moves down, an internet-facing or critical one moves up. Rule: known exploitation weighs most, then exposure, asset value, EPSS and CVSS. Read 2027-01-01: NVD for CVSS, CISA KEV (catalogue of 2026-12-31), FIRST EPSS.

[Ask it again](https://moneyowed.vercel.app/miner/triage?question=We%20can%20only%20patch%20two%20this%20week%3A%20Log4Shell%2C%20Heartbleed%2C%20Spring4Shell%2C%20PrintNightmare.%20Which%20two%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 6th of 41 on VULNERABILITY_TRIAGE_GENERAL, mean score 0.4161 over 12 scored rounds, best round 0.9998 in round 325.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 107 ms, slowest 154 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: NVD, CISA Known Exploited Vulnerabilities, EPSS

## Files

- [Definition](../../miner/moneyowed-fix-first.yaml) and [registration record](../../miner/registration-fix-first.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
