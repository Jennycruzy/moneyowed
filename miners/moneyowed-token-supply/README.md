# Token supply

How many of a token exist, read from its own contract on each network with the block and the part held at burn addresses. Bridged copies are left out of the sum, and a stated supply is held against the contract.

Miner **7983** on [Telegraph](https://telegraphprotocol.com), serving `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/token-supply --data-urlencode "question=How much USDC exists across all chains?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**A project claims PEPE supply is 420.69 trillion. Verify.**

> YES, THAT IS RIGHT: 420,690,000,000,000 is within 1% of the contract's figure. TOTAL SUPPLY: 420,689,899,644,005.29 PEPE on Ethereum, of which 6,917,589,795,909.76 sit at burn addresses and can never move, leaving 413,772,309,848,095.53. Contract: 0x6982508145454Ce325dDbE47a25d4ec3d2311933. Ethereum block 26,760,355, read 2027-01-01 22:22 UTC. This is what the contract holds as total supply; how much circulates depends on what the issuer has locked, which a contract does not show.

[Ask it again](https://moneyowed.vercel.app/miner/token-supply?question=A%20project%20claims%20PEPE%20supply%20is%20420.69%20trillion.%20Verify.)

**How much USDC exists across all chains?**

> TOTAL SUPPLY OF USDC: 61,710,117,496.61 over the 7 networks where it is issued and that are read here. 46,570,981,812.12 USDC on Ethereum; 4,277,901,830.96 USDC on Base; 550,861,132.19 USDC on Polygon; 1,956,409,950.92 USDC on Arbitrum One; 135,692,368.97 USDC on OP Mainnet; 1,488,999,877.43 USDC on BNB Smart Chain (a bridged copy, backed by tokens locked on another network, so not in the sum); 216,796,358.45 USDC on Avalanche C-Chain; 8,001,474,042.96 USDC on Solana. Contracts: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 (Ethereum), 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 (Base), 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359 (Polygon), 0xaf88d065e77c8cC2239327C5EDb3A432268e5831 (Arbitrum One), 0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85 (OP Mainnet), 0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d (BNB Smart Chain), 0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E (Avalanche C-Chain), EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v (Solana). Ethereum block 26,760,355, Base block 78,258,928, Polygon block 100,091,079, Arbitrum One block 538,772,423, OP Mainnet block 161,621,692, BNB Smart Chain block 142,830,719, Avalanche C-Chain block 104,635,910, Solana slot 488,758,157, read 2027-01-01 22:22 UTC. This is what the contract holds as total supply; how much circulates depends on what the issuer has locked, which a contract does not show.

[Ask it again](https://moneyowed.vercel.app/miner/token-supply?question=How%20much%20USDC%20exists%20across%20all%20chains%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 285 ms, slowest 403 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the token's own contract on public nodes, and CoinLore for coins

## Files

- [Definition](../../miner/moneyowed-token-supply.yaml) and [registration record](../../miner/registration-token-supply.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
