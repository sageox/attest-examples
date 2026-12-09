---
doc-audience: human
status: validated
aliases:
  verification:
    - "the meter \"{meter}\" should be unavailable"
---

# Verification: meter unavailable

Always available off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-unavailable
operations:
  - call:
      surface: web
      module: helper-math
      verb: meterUnavailable
    body:
      meter: $METER
    assert:
      - expr: '.data.matches == true'
        check: "the meter kept reporting although its source was unavailable"
```
