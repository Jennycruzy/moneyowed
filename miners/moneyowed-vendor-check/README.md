# Supplier check

Whether a supplier is who it says it is before it is paid: tax number, registration, bank account and sanctions.

Miner **7723** on [Telegraph](https://telegraphprotocol.com), serving `VENDOR_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/vendor --data-urlencode "question=Verify supplier Google Ireland Limited, VAT IE6388047V, before we pay them."
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Verify supplier Google Ireland Limited, VAT IE6388047V, before we pay them.**

> VERIFIED: Google Ireland Limited passed every check asked for. Passed: Tax number: VAT number IE6388047V is valid in the EU register (VIES), held by GOOGLE IRELAND LIMITED, 3RD FLOOR, GORDON HOUSE, BARROW STREET, DUBLIN 4. Registration: GOOGLE IRELAND LIMITED is an active legal entity in the LEI register (LEI YYPPRNO5HB304LHFVG31, company number 368047), GORDON HOUSE, BARROW STREET, DUBLIN 4, D04 E5W5, DUBLIN, IE. Sanctions: no entry with this name or a listed alias on the US OFAC SDN and UN Security Council lists (read 2027-01-01). Spelling variants and owners are not screened.

[Ask it again](https://moneyowed.vercel.app/miner/vendor?question=Verify%20supplier%20Google%20Ireland%20Limited%2C%20VAT%20IE6388047V%2C%20before%20we%20pay%20them.)

**Check vendor Contoso Ireland Ltd with VAT number IE6388047V.**

> NOT VERIFIED: hold Contoso Ireland Ltd, one check failed. Failed: Tax number: VAT number IE6388047V is valid but belongs to GOOGLE IRELAND LIMITED, not Contoso Ireland Ltd. Passed: Sanctions: no entry with this name or a listed alias on the US OFAC SDN and UN Security Council lists (read 2027-01-01). Spelling variants and owners are not screened. Not checked: Registration: no company named Contoso Ireland Ltd is in the LEI register; many real companies have no LEI, so this neither confirms nor rules it out.

[Ask it again](https://moneyowed.vercel.app/miner/vendor?question=Check%20vendor%20Contoso%20Ireland%20Ltd%20with%20VAT%20number%20IE6388047V.)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 5th of 26 on VENDOR_VERIFY_GENERAL, mean score 0.4887 over 9 scored rounds, best round 0.9995 in round 325.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 274 ms, slowest 1448 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: EU VIES, the LEI register, national company registers, sanctions lists

## Files

- [Definition](../../miner/moneyowed-vendor-check.yaml) and [registration record](../../miner/registration-vendor-check.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
