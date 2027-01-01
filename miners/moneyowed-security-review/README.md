# Security review

Whether the software in use has known flaws, leaked keys or unsafe settings, in packages, code or a described setup.

Miner **7775** on [Telegraph](https://telegraphprotocol.com), serving `SECURITY_REVIEW_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/security-review --data-urlencode "question=Scan these dependencies for known CVEs: lodash 4.17.15, express 4.16.0"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Audit this Java XML invoice parser: DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance(); DocumentBuilder db = dbf.newDocumentBuilder(); Document doc = db.parse(uploadInputStream);**

> NOT SAFE AS IT IS: 1 finding (1 high). 1. High: the XML parser is created with its default settings, which read DOCTYPE declarations and outside entities (XXE): a crafted file can make the server read its own files, call internal addresses or run out of memory (CWE-611, line 1: DocumentBuilderFactory.newInstance()). Fix: switch DOCTYPE off before parsing: in Java setFeature("http://apache.org/xml/features/disallow-doctype-decl", true); where DTDs are needed, turn off external-general-entities and external-parameter-entities, setXIncludeAware(false) and setExpandEntityReferences(false); then test with a file that names an outside entity. Checked 2027-01-01: the text against fixed rules for leaked keys, unsafe settings and common injection patterns. This is not a full audit, so logic errors can remain.

[Ask it again](https://moneyowed.vercel.app/miner/security-review?question=Audit%20this%20Java%20XML%20invoice%20parser%3A%20DocumentBuilderFactory%20dbf%20%3D%20DocumentBuilderFactory.newInstance%28%29%3B%20DocumentBuilder%20db%20%3D%20dbf.newDocumentBuilder%28%29%3B%20Document%20doc%20%3D%20db.parse%28uploadInputStream%29%3B)

**Scan these dependencies for known CVEs: lodash 4.17.15, express 4.16.0**

> NOT SAFE AS IT IS: 7 findings (3 high, 3 medium, 1 low). 1. lodash 4.17.15 (npm) has 5 known flaws: CVE-2021-23337 high, Command Injection in lodash (fixed in 4.17.21); CVE-2020-8203 high, Prototype Pollution in lodash (fixed in 4.17.19); CVE-2026-4800 high, lodash vulnerable to Code Injection via `_.template` imports key names (fixed in 4.18.0); CVE-2020-28500 medium, Regular Expression Denial of Service (ReDoS) in lodash (fixed in 4.17.21); and 1 more. Update to 4.18.0 or later, which fixes all of them. 2. express 4.16.0 (npm) has 2 known flaws: CVE-2024-29041 medium, Express.js Open Redirect in malformed URLs (fixed in 4.19.2); CVE-2024-43796 low, express vulnerable to XSS via response.redirect() (fixed in 4.20.0). Update to 4.20.0 or later, which fixes all of them. Checked 2027-01-01: packages against OSV. This is not a full audit, so logic errors can remain.

[Ask it again](https://moneyowed.vercel.app/miner/security-review?question=Scan%20these%20dependencies%20for%20known%20CVEs%3A%20lodash%204.17.15%2C%20express%204.16.0)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 8th of 32 on SECURITY_REVIEW_GENERAL, mean score 0.5521 over 10 scored rounds, best round 0.9808 in round 323.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 302 ms, slowest 347 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: OSV advisories for eight package systems, and fixed rules for code

## Files

- [Definition](../../miner/moneyowed-security-review.yaml) and [registration record](../../miner/registration-security-review.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
