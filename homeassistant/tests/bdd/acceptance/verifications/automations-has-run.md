---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the automation has run"
---

# Verification: The automation has run

The automation's own dialog shows when it was last triggered, not Never.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-has-run
operations:
  - call:
      surface: web
      module: automations
      verb: lastTriggered
    assert:
      - expr: '.data.never == false'
        check: the automation ran when its trigger happened
```
