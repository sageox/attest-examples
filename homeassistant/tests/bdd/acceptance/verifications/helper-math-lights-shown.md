---
doc-audience: human
status: validated
aliases:
  verification:
    - "the three lights should be shown again"
---

# Verification: lights shown

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-lights-shown
operations:
  - call:
      surface: web
      module: helper-math
      verb: lightsHidden
    body:
      hidden: "false"
    assert:
      - expr: '.data.matches == true'
        check: "the members are still hidden"
```
