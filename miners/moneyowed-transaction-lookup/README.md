# Transaction lookup

What one blockchain transaction did: confirmed, reverted, pending or not found, with its block, time, sender, receiver, amounts and fee. Seven EVM chains, Solana and Bitcoin; the network is found when it is not named.

Miner **7979** on [Telegraph](https://telegraphprotocol.com), serving `ONCHAIN_TX_LOOKUP_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/transaction --data-urlencode "question=What happened in transaction 0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Bitcoin transaction a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d**

> CONFIRMED, SUCCESS on Bitcoin: block 57,043, 2010-05-22 18:16 UTC, 925,633 confirmations so far. It paid 10,000 BTC to 17SkEw2md5avVNyYgj6RiXuQKNwkXaxFyQ. Sender: 1XPTgDRhN8RFnzniWCddobD9iKZatrvH4. Fee: 0.99 BTC, paid by the sender. Read now from a public Bitcoin node; see https://mempool.space/tx/a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d.

[Ask it again](https://moneyowed.vercel.app/miner/transaction?question=Bitcoin%20transaction%20a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d)

**What happened in transaction 0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a?**

> CONFIRMED, SUCCESS on Ethereum: block 26,758,286, 2027-01-01 15:24 UTC, 2,070 confirmations so far. Token moved: 92.86 USDC from 0x55fe002aeff02f77364de339a1292923a15844b8 to 0x0510b1a8b756836e0563358737d445aa8589cfe7. Sender: 0x55fe002aeff02f77364de339a1292923a15844b8. Called: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48. Gas used: 45,160. Fee: 0.00010510723154076 ETH, paid by the sender. Read now from a public Ethereum node; see https://etherscan.io/tx/0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a.

[Ask it again](https://moneyowed.vercel.app/miner/transaction?question=What%20happened%20in%20transaction%200xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 187 ms, slowest 474 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: public nodes of each network, read live

## Files

- [Definition](../../miner/moneyowed-transaction-lookup.yaml) and [registration record](../../miner/registration-transaction-lookup.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
