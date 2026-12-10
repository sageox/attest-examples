---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the Energy dashboard tab \"{present}\" and no tab \"{absent}\""
---

# Verification: energy-accounting-tab-without

The tab whose cards are all hidden is gone; another tab remains.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-tab-without
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: energyTabs
    body:
      present: $PRESENT
      absent: $ABSENT
    assert:
      - expr: '.data.matches == true'
        check: the Energy dashboard tabs are not what the hidden cards leave
```
