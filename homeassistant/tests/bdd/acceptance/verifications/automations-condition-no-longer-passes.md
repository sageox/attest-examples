---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the condition no longer passes"
---

# Verification: The condition shows it no longer passes

The live badge on the condition changed by itself to say it does not pass.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-condition-no-longer-passes
operations:
  - call:
      surface: web
      module: automations
      verb: conditionStatus
    body:
      expected: "Condition did not pass"
    assert:
      - expr: '.data.status == "Condition did not pass"'
        check: the condition shows it is now blocking the automation
```
