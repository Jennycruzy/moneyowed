# Payment number

Whether a card prefix, US routing number, IBAN or SWIFT code is valid, and for cards, IBANs and SWIFT codes which bank it belongs to.

Miner **7780** on [Telegraph](https://telegraphprotocol.com), serving `PAYMENT_METHOD_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/payment-number --data-urlencode "question=Is BIN 411111 a valid Visa, and is 021000021 an active ACH routing number?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Is BIN 411111 a valid Visa, and is 021000021 an active ACH routing number?**

> 2 of 2 numbers are valid. 1. BIN 411111 IS VALID AS VISA: Visa numbers start with 4. Issuer in the open card list: CONOTOXIA SP. Z O.O, Poland; debit classic card. That list is made by volunteers and dates from February 2025, so take the issuer as likely, not proven. 411111 also begins a published test card number, which payment companies use for trials and which moves no money. 2. Routing number 021000021 IS VALID: its check digit is right, and 02 places it in the New York Federal Reserve district. The digits do not show which bank holds it, and no bank is named here: look the number up in the Federal Reserve's own search at frbservices.org, which also shows whether it takes ACH and wires today, and compare the name with the bank you expect. ACTIVE OR NOT IS NOT SHOWN: a valid number is typed correctly; it does not prove that the account or card is open, funded or held by the person named. Only the bank can show that.

[Ask it again](https://moneyowed.vercel.app/miner/payment-number?question=Is%20BIN%20411111%20a%20valid%20Visa%2C%20and%20is%20021000021%20an%20active%20ACH%20routing%20number%3F)

**Is 021000022 a valid ABA routing number?**

> Routing number 021000022 IS NOT VALID: its check digit is wrong, so at least one digit is mistyped. Do not send money to it.

[Ask it again](https://moneyowed.vercel.app/miner/payment-number?question=Is%20021000022%20a%20valid%20ABA%20routing%20number%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 10th of 17 on PAYMENT_METHOD_VERIFY_GENERAL, mean score 0.4806 over 12 scored rounds, best round 0.9996 in round 323.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 125 ms, slowest 135 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: each number's own check rules and open bank lists

## Files

- [Definition](../../miner/moneyowed-payment-number.yaml) and [registration record](../../miner/registration-payment-number.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
