---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told why \"{meter}\" cannot be used"
---

# Verification: The energy settings say what is wrong

The energy settings report that the meter has a negative state where a positive one is expected, naming it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-told-why
operations:
  - call:
      surface: web
      module: energy
      verb: toldWhy
    body:
      meter: $METER
    assert:
      - expr: '.data.told == true'
        check: Home Assistant explains that the meter reads below zero
```
