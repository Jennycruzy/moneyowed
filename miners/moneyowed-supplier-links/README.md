# Supplier links and orders

Who an organisation buys from and sells to, and whether an order, its terms and its approvals hold up on the figures given.

Miner **7116** on [Telegraph](https://telegraphprotocol.com), serving `PURCHASE_ORDER_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/links --data-urlencode "question=Who is exposed to the Woolworths cyber attack?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Three purchase orders of USD 4,900 each were raised on the same day to the same supplier. The approval limit is USD 5,000. Should they be approved?**

> YES, IT LOOKS LIKE ORDER SPLITTING: 3 × USD 4,900 = USD 14,700, which is over the limit of USD 5,000, while each order stays just under it. Treat them as one order of USD 14,700: hold them, get the approval that the full sum needs, and ask who split them and why. It can be innocent, for example separate sites or dates, but that must be shown in writing. Worked out from the figures in the question.

[Ask it again](https://moneyowed.vercel.app/miner/links?question=Three%20purchase%20orders%20of%20USD%204%2C900%20each%20were%20raised%20on%20the%20same%20day%20to%20the%20same%20supplier.%20The%20approval%20limit%20is%20USD%205%2C000.%20Should%20they%20be%20approved%3F)

**Who is exposed to the Woolworths cyber attack?**

> Published statements, each quoted with its page: Woolworths Group is supplied by 18 named companies, newest first: Inghams Group (chicken and turkey; 2026), Tilba Dairy (milk; 2026), Nippy's (beverages; 2026), Cobram Estate Olives (olive oil; 2026), Elixinol Wellness (bulk hemp seed and protein for the Macro range, to April 2028; 2026), Lindsay Australia (transport to about 40 stores from Mackay to Cairns, five years from October 2026, AUD 30 to 36 million a year expected; 2026) and 12 more in the list. Woolworths Group supplies 1 named company: Endeavour Group (named as its third party service provider; some Endeavour systems depend on it; 2026). Effects stated by the companies (Woolworths cyber incidents, December 2026): Inghams put the impact on itself at between AUD 10 million and AUD 20 million; Tilba Dairy said it had to dispose of some product; Nippy's said it could lose up to AUD 50,000 a week if its stock was not collected; Cobram Estate Olives said Woolworths ordering was hurt for 10 days; Endeavour Group said some of its systems were affected, with no material financial impact as at 10 December.

[Ask it again](https://moneyowed.vercel.app/miner/links?question=Who%20is%20exposed%20to%20the%20Woolworths%20cyber%20attack%3F)

## Evidence

- Quality: On Telegraph's own scoring, rounds 318 to 329: 1st of 17 on PURCHASE_ORDER_VERIFY_GENERAL, mean score 0.6881 over 12 scored rounds, best round 0.9998 in round 329.
- Availability: active on Telegraph's node. 8 timed answers at the public address on 1 Jan 2027: 0 failed, median 142 ms, slowest 1230 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: AusTender contract notices, published supplier lists, and the figures in the question

## Files

- [Definition](../../miner/moneyowed-supplier-links.yaml) and [registration record](../../miner/registration-links.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
