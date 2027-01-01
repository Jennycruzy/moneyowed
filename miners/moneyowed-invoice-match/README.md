# Invoice match

Whether an invoice ties out with its order, goods receipt, ledger entry or payment, point by point.

Miner **7778** on [Telegraph](https://telegraphprotocol.com), serving `INVOICE_LEDGER_RECONCILE_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/invoice-match --data-urlencode "question=Invoice: 100 units at \$12.50. PO: 100 units at \$12.00. Receipt: 95 units. Do they match?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Invoice: 100 units at $12.50. PO: 100 units at $12.00. Receipt: 95 units. Do they match?**

> DOES NOT RECONCILE: 2 points do not tie out, USD 110.00 in question. 1. The item: 100 invoiced, 95 received, 5 billed without goods (USD 62.50). 2. The item: invoiced at USD 12.50, ordered at USD 12.00, USD 0.50 too much a unit (USD 50.00 on 100). Supported by the order and receipt: USD 1,140.00. Hold the difference, or ask for a credit note. Figures: 100 × USD 12.50 = USD 1,250.00; total USD 1,250.00. Agreed: the item: quantity against the order. Worked out from the figures in the question; the documents themselves were not seen.

[Ask it again](https://moneyowed.vercel.app/miner/invoice-match?question=Invoice%3A%20100%20units%20at%20%2412.50.%20PO%3A%20100%20units%20at%20%2412.00.%20Receipt%3A%2095%20units.%20Do%20they%20match%3F)

**Order PO-77 was raised for GBP 4,200. The supplier billed USD 4,200 on invoice INV-9. Can accounts payable match it?**

> NO, NOT AS IT STANDS: PO-77 is for GBP 4,200.00 and invoice INV-9 is for USD 4,200.00. The number is the same but the currency is not, so the amounts are not equal. No exchange rate is given, so the gap cannot be put in figures. Hold the invoice and ask the supplier for one in GBP, or have the order amended to USD. Worked out from the figures in the question; the documents themselves were not seen.

[Ask it again](https://moneyowed.vercel.app/miner/invoice-match?question=Order%20PO-77%20was%20raised%20for%20GBP%204%2C200.%20The%20supplier%20billed%20USD%204%2C200%20on%20invoice%20INV-9.%20Can%20accounts%20payable%20match%20it%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 9th of 21 on INVOICE_LEDGER_RECONCILE_GENERAL, mean score 0.2371 over 12 scored rounds, best round 0.9645 in round 328.
- Availability: active on Telegraph's node. 8 timed answers at the public address on 1 Jan 2027: 0 failed, median 116 ms, slowest 195 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the documents quoted in the question; every line is worked out again

## Files

- [Definition](../../miner/moneyowed-invoice-match.yaml) and [registration record](../../miner/registration-invoice-match.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
