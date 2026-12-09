---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the device \"{device}\" reporting in the devices list"
---

# Verification: The device is still listed and reporting

The devices list still has the device, and it is alive with a reading.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-still-reporting
operations:
  - call:
      surface: web
      module: connectivity
      verb: deviceListed
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device is still in the devices list
  - call:
      surface: web
      module: connectivity
      verb: reportsAgain
    body:
      device: $DEVICE
    assert:
      - expr: '.data.reports == true'
        check: the device is still reporting
```
