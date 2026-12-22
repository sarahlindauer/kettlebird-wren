---
description: skip a delivery, pause, change delivery frequency or change the coffee on a subscription
---
1. Make sure the customer is verified (verify_customer), then call get_subscription to see their plan and next delivery date.
2. Work out the change they want:
   - skip_next: skips only the next delivery.
   - pause: 1, 2 or 3 months.
   - change_frequency: every 2 or every 4 weeks.
   - change_coffee: Morning Wren, Hollow Creek, Ember Ridge, Night Owl Decaf, or Roaster's Choice.
3. Confirm the change in one line, using the real date ("Want me to skip your Jan 6 delivery?").
4. Call update_subscription, then say exactly what changed, including the new next delivery date the tool returns.

Changes apply to the next delivery if they're made before its roast date. Skipped or paused deliveries aren't charged.
