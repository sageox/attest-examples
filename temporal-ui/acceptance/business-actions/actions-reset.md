---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} resets it to just after its payment, giving the reason \"{reason}\""
---

# Business Action: Reset the open workflow to just after its payment

From the failed workflow's page: Reset, pick the first completed workflow
task after the card was charged, type the reason, confirm. The new run
replays everything up to that point from history, so the card is not charged
again, and runs the rest anew. Done when the page says it was reset.

**Fails when:** the history has no such point, the dialog does not offer
it, or the page never says the workflow was reset.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-reset
operations:
  - call:
      surface: web
      module: actions
      verb: reset
    body:
      after: chargeCard
      reason: $REASON
    assert:
      - expr: '.status == "completed"'
        check: the Reset Workflow dialog offered the point and took the reason
      - expr: '.data.confirmed == true'
        check: the page to say the workflow was reset
```
