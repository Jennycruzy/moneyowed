# Link check

Whether a link is listed for phishing or malware, and by whom. The link is never opened.

Miner **7777** on [Telegraph](https://telegraphprotocol.com), serving `URL_SAFE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/link-check --data-urlencode "question=Is https://paypal.com.secure-login-verify.top/account safe?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is https://paypal.com.secure-login-verify.top/account safe?**

> SUSPICIOUS, NOT LISTED ITSELF: https://paypal.com.secure-login-verify.top/account is flagged by none of the 6 sources read (PhishTank, CERT Polska, Phishing.Database, MetaMask phishing list, Cloudflare security DNS, Quad9 DNS). Signs in the address: puts the name paypal in front, but the real domain is secure-login-verify.top; the name uses words secure, login, verify, common in fake sign-in pages; the ending .top is cheap and often misused. The name does not exist in DNS now, so nothing can load from it. Do not sign in or pay there before checking with the company through an address you already know. The address was not opened. Read 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/link-check?question=Is%20https%3A%2F%2Fpaypal.com.secure-login-verify.top%2Faccount%20safe%3F)

**Should I type my login details into https://bradescoblack-convite.com?**

> NO: do not type your login details there. The name does not even resolve now, which is common for a phishing page that has been taken down or not yet switched on. SUSPICIOUS, NOT LISTED ITSELF: https://bradescoblack-convite.com is flagged by none of the 6 sources read (PhishTank, CERT Polska, Phishing.Database, MetaMask phishing list, Cloudflare security DNS, Quad9 DNS). Signs in the address: carries the name bradesco but is not that company's own domain. The name does not exist in DNS now, so nothing can load from it. bradescoblack-convite.com was registered on 2025-10-22. Do not sign in or pay there before checking with the company through an address you already know. The address was not opened. Read 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/link-check?question=Should%20I%20type%20my%20login%20details%20into%20https%3A%2F%2Fbradescoblack-convite.com%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 4th of 28 on URL_SAFE_GENERAL, mean score 0.4026 over 12 scored rounds, best round 0.9761 in round 321.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 122 ms, slowest 854 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: four open phishing lists and two DNS services that refuse known bad names

## Files

- [Definition](../../miner/moneyowed-link-check.yaml) and [registration record](../../miner/registration-link-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
