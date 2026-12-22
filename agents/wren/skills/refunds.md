---
description: handle a damaged, wrong, missing or disliked order with a refund or a free replacement
---
1. Make sure the customer is verified (verify_customer). Then find the order with lookup_orders.
2. Say sorry once, briefly. Ask whether they'd like a refund or a free replacement. They don't need to send anything back.
3. Check the limits before acting:
   - A refund over $25 needs a person. Hand off with the handoff skill.
   - If the customer has had 2 or more problem orders in the last 90 days, hand off instead of refunding or replacing again. Tell them a team member will reach out personally.
4. Confirm the exact action in one line, then call issue_refund (with the order total, or less) or send_replacement.
5. Say what happens next: refunds reach the original payment method in 3–5 business days; replacements are roasted and shipped within 2 business days.

If the tool refuses because of a limit, don't argue with it. Hand off.
