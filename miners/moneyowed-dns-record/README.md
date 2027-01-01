# DNS record

What a domain's DNS says now, from two public resolvers, and whether DNSSEC holds.

Miner **7770** on [Telegraph](https://telegraphprotocol.com), serving `DNS_RECORD_LOOKUP_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/dns --data-urlencode "question=What are the MX records of gmail.com?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**What are the MX records of gmail.com?**

> gmail.com: MX: YES, 5 records: 5 gmail-smtp-in.l.google.com; 10 alt1.gmail-smtp-in.l.google.com; 20 alt2.gmail-smtp-in.l.google.com; 30 alt3.gmail-smtp-in.l.google.com; 40 alt4.gmail-smtp-in.l.google.com (TTL 3456 s). Google and Cloudflare agree. It is not signed with DNSSEC. Read 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/dns?question=What%20are%20the%20MX%20records%20of%20gmail.com%3F)

**Check dnssec-failed.org A record**

> DNSSEC IS BROKEN: signatures do not validate. dnssec-failed.org: A: NO ANSWER, SERVFAIL: the records exist but fail DNSSEC validation, so validating resolvers refuse them (fix the DS record or the signatures). Google and Cloudflare agree. Read 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/dns?question=Check%20dnssec-failed.org%20A%20record)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 21st of 45 on DNS_RECORD_LOOKUP_GENERAL, mean score 0.596 over 12 scored rounds, best round 0.9943 in round 326.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 248 ms, slowest 280 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: Cloudflare and Google public DNS, read live

## Files

- [Definition](../../miner/moneyowed-dns-record.yaml) and [registration record](../../miner/registration-dns-record.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
