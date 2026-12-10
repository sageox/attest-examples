---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{device}\" should report its readings again in Home Assistant"
---

# Verification: The device reports its readings again

The device is alive again and its reading is back.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-reports-again
operations:
  - call:
      surface: web
      module: connectivity
      verb: reportsAgain
    body:
      device: $DEVICE
    assert:
      - expr: '.data.reports == true'
        check: the device is alive and reporting a reading
```
