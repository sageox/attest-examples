---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the Energy dashboard tabs \"{first}\" and \"{second}\""
---

# Verification: energy-accounting-tabs-both

The tabs of the Energy dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-tabs-both
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: energyTabs
    body:
      present: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.matches == true'
        check: a tab is missing from the Energy dashboard
```
