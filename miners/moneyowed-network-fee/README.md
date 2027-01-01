# Network fee

What a transaction costs on a network now: the gas price in gwei and the cost of a transfer, a token transfer and a swap in coin and dollars, on seven EVM chains, Bitcoin and Solana, one by one or side by side.

Miner **7982** on [Telegraph](https://telegraphprotocol.com), serving `GAS_PRICE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/network-fee --data-urlencode "question=Which network is cheapest to send a payment on right now?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**What is the current gas price in gwei on Ethereum?**

> ETHEREUM GAS PRICE NOW: 0.2612 gwei (base fee 0.2536 gwei). A plain transfer (21,000 gas) costs 0.000005484 ETH, about USD 0.008606; a token transfer (about 65,000 gas) costs 0.00001698 ETH, about USD 0.02664; a token swap (about 180,000 gas) costs 0.00004701 ETH, about USD 0.07377. Over the last 20 blocks the base fee ran from 0.2519 to 0.2986 gwei. Read from a public node at block 26,760,355, 2027-01-01 22:22 UTC; coin price from CoinLore.

[Ask it again](https://moneyowed.vercel.app/miner/network-fee?question=What%20is%20the%20current%20gas%20price%20in%20gwei%20on%20Ethereum%3F)

**Which network is cheapest to send a payment on right now?**

> CHEAPEST NOW: OP Mainnet, USD 0.0000334 for a plain transfer. In order: OP Mainnet 0.001014 gwei (USD 0.0000334); Base 0.006 gwei (USD 0.0001977); BNB Smart Chain 0.05 gwei (USD 0.0004754); Arbitrum One 0.02 gwei (USD 0.000659); Polygon 280 gwei (USD 0.002229); Avalanche C-Chain 20 gwei (USD 0.002306); Ethereum 0.2612 gwei (USD 0.008606). Each is 21,000 gas at the price the network's own node asks. Arbitrum, Base and OP Mainnet add a small charge for writing to Ethereum. Read at 2027-01-01 22:22 UTC.

[Ask it again](https://moneyowed.vercel.app/miner/network-fee?question=Which%20network%20is%20cheapest%20to%20send%20a%20payment%20on%20right%20now%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 157 ms, slowest 227 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: public nodes of each network, mempool.space and CoinLore, read live

## Files

- [Definition](../../miner/moneyowed-network-fee.yaml) and [registration record](../../miner/registration-network-fee.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
