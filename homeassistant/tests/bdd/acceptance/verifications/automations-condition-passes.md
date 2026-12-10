---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the condition currently passes"
---

# Verification: The condition shows it passes

The live badge on the condition (2026.6) says it passes right now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-condition-passes
operations:
  - call:
      surface: web
      module: automations
      verb: conditionStatus
    body:
      expected: "Condition passes"
    assert:
      - expr: '.data.status == "Condition passes"'
        check: the condition shows it passes right now
```
