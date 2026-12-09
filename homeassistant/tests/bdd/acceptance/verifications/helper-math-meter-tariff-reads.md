---
doc-audience: human
status: validated
aliases:
  verification:
    - "the meter \"{meter}\" tariff {tariff} should read {value}"
---

# Verification: meter tariff reads

One tariff's reading.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-meter-tariff-reads
operations:
  - call:
      surface: web
      module: helper-math
      verb: meterReads
    body:
      meter: $METER
      tariff: $TARIFF
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: "the tariff counted a different amount than was consumed while it was selected"
```
