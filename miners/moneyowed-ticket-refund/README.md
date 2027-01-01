# Ticket refund

What a ticket's own terms give back and what a change costs: penalties, booking fees, fare differences and free-change deadlines, with the US 24-hour rule and the refund due when the airline cancels. Rules that are not in the question are not guessed.

Miner **7991** on [Telegraph](https://telegraphprotocol.com), serving `FARE_RULE_VERIFY_GENERAL`. Part of [MONEY OWED](../../README.md). Every answer is worked out by plain code, with no language model.

## Try it

In a browser, no key and no wallet: [the miners page](https://moneyowed.vercel.app/miners). From a terminal:

```bash
curl -sG https://moneyowed.vercel.app/miner/ticket-refund --data-urlencode "question=Fare EUR 80, refundable with a cancellation penalty of EUR 12. Date change fee EUR 5. Separate booking fee EUR 9 is non-refundable. How much cash comes back if I cancel?"
```

## Real answers

Asked on 1 January 2027. Questions about today get a newer answer now.

**Fare EUR 80, refundable with a cancellation penalty of EUR 12. Date change fee EUR 5. Separate booking fee EUR 9 is non-refundable. How much cash comes back if I cancel?**

> YES, REFUNDABLE: EUR 68 COMES BACK (EUR 80 fare less the EUR 12 cancellation penalty); the separate EUR 9 booking fee is not refunded. Changing costs EUR 5. Worked out only from the terms in the question.

[Ask it again](https://moneyowed.vercel.app/miner/ticket-refund?question=Fare%20EUR%2080%2C%20refundable%20with%20a%20cancellation%20penalty%20of%20EUR%2012.%20Date%20change%20fee%20EUR%205.%20Separate%20booking%20fee%20EUR%209%20is%20non-refundable.%20How%20much%20cash%20comes%20back%20if%20I%20cancel%3F)

**Flex fare: change free until 24 hours before departure, then 70 dollars plus the fare difference. I change 10 hours before and the new fare is 45 dollars higher. What do I pay?**

> THE CHANGE COSTS USD 115: USD 70 change fee plus USD 45 fare difference. The free period ends 24 hours before departure and you change 10 hours before, so it is past it and the fee applies. Worked out only from the terms in the question.

[Ask it again](https://moneyowed.vercel.app/miner/ticket-refund?question=Flex%20fare%3A%20change%20free%20until%2024%20hours%20before%20departure%2C%20then%2070%20dollars%20plus%20the%20fare%20difference.%20I%20change%2010%20hours%20before%20and%20the%20new%20fare%20is%2045%20dollars%20higher.%20What%20do%20I%20pay%3F)

## Evidence

- Quality: registered on 2027-01-01, active since 1 January 2027; too new for scored rounds to be claimed here.
- Availability: active on Telegraph's node. 6 timed answers at the public address on 1 Jan 2027: 0 failed, median 102 ms, slowest 111 ms.
- Serving conditions: $0.01 per answer through Telegraph, free when called directly; up to 5 requests a second; no language model and no paid key.
- Reads its facts from: the terms in the question, and 14 CFR 259.5 and 260

## Files

- [Definition](../../miner/moneyowed-ticket-refund.yaml) and [registration record](../../miner/registration-ticket-refund.json)
- [Full guide](../../docs/part-2-miners.md), with sources and licences
- [Code map](../../docs/code-map.md)
