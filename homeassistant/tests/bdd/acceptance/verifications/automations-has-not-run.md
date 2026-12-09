---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the automation has not run"
---

# Verification: The automation has not run

The automation's own dialog says it was last triggered: Never.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-has-not-run
operations:
  - call:
      surface: web
      module: automations
      verb: lastTriggered
    assert:
      - expr: '.data.never == true'
        check: the automation has never run; a disabled automation must stay quiet
```
