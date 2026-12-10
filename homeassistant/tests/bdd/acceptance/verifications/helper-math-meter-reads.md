---
doc-audience: human
status: validated
aliases:
  verification:
    - "the meter \"{meter}\" should read {value}"
---

# Verification: meter reads

A meter without tariffs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-reads
operations:
  - call:
      surface: web
      module: helper-math
      verb: meterReads
    body:
      meter: $METER
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: "the meter shows a different total than its source movement implies"
```
