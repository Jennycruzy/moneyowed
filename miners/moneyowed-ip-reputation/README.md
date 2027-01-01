# IP reputation

Whether an address in the logs is known for attacks, and who owns its network.

Miner **7776** on [Telegraph](https://telegraphprotocol.com), serving `THREAT_IP_REPUTATION_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/ip-reputation --data-urlencode "question=Is 185.220.101.1 malicious?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is 185.220.101.1 malicious?**

> SUSPICIOUS: 185.220.101.1 is on 1 of 5 lists, risk 45 of 100: Tor Project exit list (a Tor exit: many unknown people share it, so it says who carries the traffic, not who sent it). It belongs to AS60729 TORSERVERS-NET Stiftung Erneuerbare Freiheit (DE), name berlin01.tor-exit.artikel10.org; its abuse contact is in the registry's own record, rdap.org/ip/185.220.101.1. Do not block on this alone: ask for a second factor, and watch it. Lists read by 2027-01-01 22:22 UTC; an address can change hands, so check the date of what you saw.

[Ask it again](https://moneyowed.vercel.app/miner/ip-reputation?question=Is%20185.220.101.1%20malicious%3F)

**203.0.113.45 made 1,200 failed SSH logins in 10 minutes. Risk?**

> HIGH RISK ON WHAT THE QUESTION REPORTS, risk 85 of 100. The question itself reports 1,200 failed logins in 10 minutes, a rate only a program reaches (password guessing); that was not checked here, but if right it is reason enough to block 203.0.113.45, listed or not. 203.0.113.45 is reserved for examples (RFC 5737), so it cannot be a botnet server or attacker on the internet, and no reputation list covers it. Seen as a source in a log, it points to a machine on your own side, or to a forged or masked address. Lists read by 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/ip-reputation?question=203.0.113.45%20made%201%2C200%20failed%20SSH%20logins%20in%2010%20minutes.%20Risk%3F)

## Evidence

- Quality: registered on 2026-12-29, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 105 ms, slowest 1942 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: Feodo, Emerging Threats, blocklist.de, CINS and Tor exit lists, and a public-domain table of networks

## Files

- [Definition](../../miner/moneyowed-ip-reputation.yaml) and [registration record](../../miner/registration-ip-reputation.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
