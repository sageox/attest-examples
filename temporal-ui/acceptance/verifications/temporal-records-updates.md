---
doc-audience: human
status: validated
aliases:
  verification:
    - "Temporal records the Update \"{name}\" on \"{id}\""
---

# Verification: Temporal's history holds the accepted Update

Asks the Temporal server, through the fixture and not the Web UI, which
Updates the workflow's history records as accepted.

**Fails when:** the history records no Update, or another one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: temporal-records-updates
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
      - expr: '.data.updates == $NAME'
        check: the history to record the accepted Update
```
