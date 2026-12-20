---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} terminates every workflow listed, giving the reason \"{reason}\""
---

# Business Action: Terminate every workflow the list shows

Ticks the checkbox at the top of the table, which selects every row shown,
then Terminate, the reason, and confirm. The batch goes to Temporal as one
job.

**Fails when:** the selection holds more or fewer workflows than the list
shows, or the page never confirms the batch.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-terminate-listed
operations:
  - call:
      surface: web
      module: actions
      verb: terminateListed
    body:
      reason: $REASON
    assert:
      - expr: '.status == "completed"'
        check: the batch Terminate dialog opened and took the reason
      - expr: '.data.everyListed == true'
        check: the selection to hold exactly the workflows listed
      - expr: '.data.confirmed == true'
        check: the page to confirm the batch terminate
```
