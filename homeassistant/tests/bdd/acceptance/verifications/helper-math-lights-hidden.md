---
doc-audience: human
status: validated
aliases:
  verification:
    - "the three lights should be hidden"
---

# Verification: lights hidden

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-lights-hidden
operations:
  - call:
      surface: web
      module: helper-math
      verb: lightsHidden
    body:
      hidden: "true"
    assert:
      - expr: '.data.matches == true'
        check: "the members were not hidden"
```
