---
doc-audience: human
status: validated
aliases:
  verification:
    - "Temporal records no Update on \"{id}\""
---

# Verification: A refused Update leaves no mark on the history

Asks the Temporal server, through the fixture and not the Web UI, which
Updates the workflow's history records. A validator's refusal happens before
Temporal writes anything, so there should be none.

**Fails when:** the history records any Update.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: temporal-records-no-update
operations:
  - call:
      surface: web
      module: page
      verb: recorded
    body:
      id: $ID
    assert:
      - expr: '.status == "completed"'
        check: Temporal answered for the workflow
      - expr: '.data.updates == ""'
        check: the history to record no Update
```
