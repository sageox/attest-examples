---
doc-audience: human
status: validated
aliases:
  verification:
    - "Temporal records \"{id}\" as {status}"
---

# Verification: Temporal itself holds the workflow in this status

Asks the Temporal server, through the fixture and not the Web UI, for the
workflow's latest run. Backs a check made on screen: what the UI showed
actually happened. The server applies a batch or a signal a moment after
accepting it, so the check asks again for up to 25 seconds.

**Fails when:** Temporal holds the workflow in another status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: temporal-records-status
operations:
  - call:
      surface: web
      module: page
      verb: recorded
    body:
      id: $ID
      status: $STATUS
    assert:
      - expr: '.status == "completed"'
        check: Temporal answered for the workflow
      - expr: '.data.status == $STATUS'
        check: Temporal to hold the workflow in this status
```
