# Product code

Whether the number on a product is real: the check digit of a barcode (GTIN, UPC, EAN), ISBN, IMEI or VIN, the GS1 office behind the prefix, and the product or vehicle listed under it. A right number is never called proof of a genuine item.

Miner **7986** on [Telegraph](https://telegraphprotocol.com), serving `PRODUCT_AUTHENTICITY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/product-code --data-urlencode "question=GTIN 4006381333932 valid?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**GTIN 4006381333932 valid?**

> NOT A VALID PRODUCT NUMBER: 4006381333932 ends in 2, and its other digits call for 1. So it was mistyped or made up, and no maker was given it. Compare it with the number printed under the bars, and ask the seller before paying.

[Ask it again](https://moneyowed.vercel.app/miner/product-code?question=GTIN%204006381333932%20valid%3F)

**VIN 1HGCM82633A004352, seller says it is a 2003 Honda Accord**

> THE VIN IS WELL FORMED, WHICH DOES NOT YET PROVE THE VEHICLE: 1HGCM82633A004352 has the right check digit (3). The US road-safety agency NHTSA decodes it as a 2003 HONDA Accord, built in UNITED STATES. Hold it against the number on the chassis and the title, and check it for theft. A right number does not prove a genuine item, because a copy can carry the number of a real one.

[Ask it again](https://moneyowed.vercel.app/miner/product-code?question=VIN%201HGCM82633A004352%2C%20seller%20says%20it%20is%20a%202003%20Honda%20Accord)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 108 ms, slowest 636 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the published check-digit rules, Open Food Facts and the US agency NHTSA

## Files

- [Definition](../../miner/moneyowed-product-code.yaml) and [registration record](../../miner/registration-product-code.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
