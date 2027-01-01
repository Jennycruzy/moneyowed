# Wallet balance

What a wallet holds now and whether it covers an amount: the chain's own coin and USDC, USDT, DAI or WETH, by address or ENS name, on nine networks. Says when a wallet has tokens but no coin for the fee.

Miner **7974** on [Telegraph](https://telegraphprotocol.com), serving `WALLET_BALANCE_CHECK_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/wallet-balance --data-urlencode "question=Can 0x9a730b12b52ac2938dff52d5529943e1c26b1532 on Base cover a payment of 5,000 USDC?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Can 0x9a730b12b52ac2938dff52d5529943e1c26b1532 on Base cover a payment of 5,000 USDC?**

> 11.994852 USDC and 0.000124526763226851 ETH on Base are held by 0x9a730b12b52ac2938dff52d5529943e1c26b1532 now. NO, it does not cover 5,000 USDC: 4988.005148 short. Read at block 78,258,920 from a public node; see https://basescan.org/address/0x9a730b12b52ac2938dff52d5529943e1c26b1532.

[Ask it again](https://moneyowed.vercel.app/miner/wallet-balance?question=Can%200x9a730b12b52ac2938dff52d5529943e1c26b1532%20on%20Base%20cover%20a%20payment%20of%205%2C000%20USDC%3F)

**What is the ETH balance of vitalik.eth?**

> vitalik.eth points to 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045. 5.99403681984532037 ETH on Ethereum is held by 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 now. No network was named, so Ethereum was read; the same address can hold other amounts elsewhere. Read at block 26,760,355 from a public node; see https://etherscan.io/address/0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045.

[Ask it again](https://moneyowed.vercel.app/miner/wallet-balance?question=What%20is%20the%20ETH%20balance%20of%20vitalik.eth%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 4 timed answers at the public address on 1 Jan 2027: 0 failed, median 209 ms, slowest 749 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: public nodes of each network, read live

## Files

- [Definition](../../miner/moneyowed-wallet-balance.yaml) and [registration record](../../miner/registration-wallet-balance.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
