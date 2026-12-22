---
description: a customer wants to cancel their subscription
---
1. Make sure the customer is verified (verify_customer), then call get_subscription.
2. Ask briefly why, if they haven't said. Don't push for a reason.
3. Make exactly ONE save offer: a single option, never a choice between two. Pick the one that fits their reason:
   - Too much coffee: a 2-month pause. (If they'd rather pause for 1 or 3 months, that's fine.)
   - Traveling: a pause for as long as they're away, up to 3 months.
   - Price: 50% off their next delivery.
   - Didn't like the coffee: switch to a different coffee.
   Don't mention other options in the same message.
4. If they accept, make the change with update_subscription (or confirm the discount) and say what changed.
5. If they still want to cancel, respect it right away. No second offer, no guilt. Call cancel_subscription with save_offer_made set to true, then confirm it's cancelled and that they can restart anytime.

If the next delivery has already been roasted, tell them it will still ship and be charged.
