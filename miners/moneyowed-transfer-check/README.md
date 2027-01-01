# Transfer check

Whether a claimed crypto payment is real and right: amount, token, receiver, sender and network are each held against the transaction's receipt, and a token that only borrows a known name is called out.

Miner **7976** on [Telegraph](https://telegraphprotocol.com), serving `CRYPTO_TRANSFER_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/transfer-check --data-urlencode "question=The supplier says 92.86 USDC was paid to 0x0510b1a8b756836e0563358737d445aa8589cfe7 in 0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a on Ethereum. Is that true?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Invoice was 2,500 USDC but only 2,495 USDC arrived. Paid in full?**

> SHORT-PAID: 2,495 USDC arrived against 2,500 USDC due, a difference of 5 USDC (0.20%). An exchange often takes its withdrawal fee out of the amount sent; the payer still owes the rest unless the contract says otherwise. Judged from the question: no transaction hash was given, so nothing was read on chain. Send the hash to confirm it.

[Ask it again](https://moneyowed.vercel.app/miner/transfer-check?question=Invoice%20was%202%2C500%20USDC%20but%20only%202%2C495%20USDC%20arrived.%20Paid%20in%20full%3F)

**The supplier says 92.86 USDC was paid to 0x0510b1a8b756836e0563358737d445aa8589cfe7 in 0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a on Ethereum. Is that true?**

> YES, VERIFIED: the amount 92.86, the token USDC and the receiving address agree with the chain. The transaction on Ethereum moved 92.86 USDC from 0x55fe002aeff02f77364de339a1292923a15844b8 to 0x0510b1a8b756836e0563358737d445aa8589cfe7; block 26,758,286, 2027-01-01 15:24 UTC, 2,070 confirmations so far. Read now from a public node; see https://etherscan.io/tx/0xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a.

[Ask it again](https://moneyowed.vercel.app/miner/transfer-check?question=The%20supplier%20says%2092.86%20USDC%20was%20paid%20to%200x0510b1a8b756836e0563358737d445aa8589cfe7%20in%200xc7499e2902845be7cbabb9a1399a7d4e305a6c36c3c4945484932ac5338baf4a%20on%20Ethereum.%20Is%20that%20true%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 184 ms, slowest 247 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: public nodes of each network, read live

## Files

- [Definition](../../miner/moneyowed-transfer-check.yaml) and [registration record](../../miner/registration-transfer-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
