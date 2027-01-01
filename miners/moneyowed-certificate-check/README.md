# Certificate check

Whether a site's TLS certificate is valid and trusted now, and what is wrong when it is not.

Miner **7771** on [Telegraph](https://telegraphprotocol.com), serving `SSL_VERIFICATION_CERT`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/certificate --data-urlencode "question=Is revoked.badssl.com certificate valid?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is revoked.badssl.com certificate valid?**

> NO, the certificate of revoked.badssl.com is not valid: its issuer has revoked it, though its dates and chain look right. Issued by Let's Encrypt, YE1, valid from 17 November 2026 to 15 February 2027 (44 days left). Covers revoked.badssl.com. TLSv1.2, prime256v1 key. Read live 2027-01-01 22:22 UTC. A valid certificate does not show that a site is honest.

[Ask it again](https://moneyowed.vercel.app/miner/certificate?question=Is%20revoked.badssl.com%20certificate%20valid%3F)

**Is expired.badssl.com certificate valid?**

> NO, the certificate of expired.badssl.com is not valid: it has expired. Issued by COMODO CA Limited, COMODO RSA Domain Validation Secure Server CA, valid from 9 April 2015 to 12 April 2015 (expired 4282 days ago). Covers *.badssl.com, badssl.com. TLSv1.2, 2048-bit key. Read live 2027-01-01 22:22 UTC. A valid certificate does not show that a site is honest.

[Ask it again](https://moneyowed.vercel.app/miner/certificate?question=Is%20expired.badssl.com%20certificate%20valid%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 308 to 329: 33rd of 42 on SSL_VERIFICATION_CERT, level with 1 other, mean score 0.9167 over 12 scored rounds, best round 1 in round 329.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 201 ms, slowest 223 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the site's own certificate chain and the issuer's revocation list

## Files

- [Definition](../../miner/moneyowed-certificate-check.yaml) and [registration record](../../miner/registration-certificate-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
