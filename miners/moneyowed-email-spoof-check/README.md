# Email spoofing

Whether mail that fakes a domain is stopped, and what a message's headers show.

Miner **7764** on [Telegraph](https://telegraphprotocol.com), serving `EMAIL_SECURITY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/email-security --data-urlencode "question=Can someone spoof email from paypal.com?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Can someone spoof email from paypal.com?**

> PROTECTED: mail that fakes paypal.com in From fails DMARC, and receivers are asked to refuse it. DMARC: present, p=reject, reports on. SPF: present and valid, ~all (others are marked suspicious), 9 of 10 DNS lookups used. DKIM: key found at selectors s1, s2. MX: mx2.paypalcorp.com, mx1.paypalcorp.com. This covers exact copies of the domain, not lookalike names. Read from public DNS 2027-01-01.

[Ask it again](https://moneyowed.vercel.app/miner/email-security?question=Can%20someone%20spoof%20email%20from%20paypal.com%3F)

**Genuine? From: billing@stripe.com Reply-To: billing@stripe-payments.co Return-Path: bounce@mailer.ru Authentication-Results: spf=pass smtp.mailfrom=bounce@mailer.ru; dkim=none; dmarc=fail**

> SPOOFING LIKELY from the headers given. DMARC failed: neither SPF nor DKIM passed for the domain in From; SPF passed only for mailer.ru, which is not the From domain stripe.com, so it proves nothing about stripe.com; replies go to another domain (stripe-payments.co), a common sign of payment fraud. Confirm any payment or bank change by calling a number you already hold. PROTECTED: mail that fakes stripe.com in From fails DMARC, and receivers are asked to refuse it. DMARC: present, p=reject, reports on. SPF: present and valid, ~all (others are marked suspicious), 7 of 10 DNS lookups used. DKIM: key found at selectors google, s1, s2, mandrill. MX: alt2.aspmx.l.google.com, aspmx.l.google.com, aspmx2.googlemail.com and 2 more. This covers exact copies of the domain, not lookalike names. Read from public DNS 2027-01-01.

[Ask it again](https://moneyowed.vercel.app/miner/email-security?question=Genuine%3F%20From%3A%20billing%40stripe.com%20Reply-To%3A%20billing%40stripe-payments.co%20Return-Path%3A%20bounce%40mailer.ru%20Authentication-Results%3A%20spf%3Dpass%20smtp.mailfrom%3Dbounce%40mailer.ru%3B%20dkim%3Dnone%3B%20dmarc%3Dfail)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 2nd of 42 on EMAIL_SECURITY_GENERAL, mean score 0.5999 over 12 scored rounds, best round 0.9343 in round 324.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 241 ms, slowest 275 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: DMARC, SPF and DKIM read live from public DNS

## Files

- [Definition](../../miner/moneyowed-email-spoof-check.yaml) and [registration record](../../miner/registration-email-spoof-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
