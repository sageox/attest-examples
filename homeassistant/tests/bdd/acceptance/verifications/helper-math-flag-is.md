---
doc-audience: human
status: validated
aliases:
  verification:
    - "the flag \"{flag}\" should be {state}"
---

# Verification: flag is

The flag's state as Home Assistant reports it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-flag-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: flagIs
    body:
      flag: $FLAG
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the flag shows a different state than the walk of readings implies"
```
