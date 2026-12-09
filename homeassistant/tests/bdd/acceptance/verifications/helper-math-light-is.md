---
doc-audience: human
status: validated
aliases:
  verification:
    - "the light \"{light}\" should be {state}"
---

# Verification: light is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-light-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: lightIs
    body:
      light: $LIGHT
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the light is in a different state"
```
