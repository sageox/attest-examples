---
doc-audience: human
status: validated
aliases:
  verification:
    - "none of the helpers this scenario made should be left in Home Assistant"
---

# Verification: Nothing the scenario made is left

Home Assistant reports none of the entities this scenario made.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-nothing-left
operations:
  - call:
      surface: web
      module: helpers
      verb: madeGone
    assert:
      - expr: '.data.allGone == true'
        check: no helper the scenario made is left behind
```
