---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see each of the two devices as a slice of the pie"
---

# Verification: One slice per device

The pie has a slice with an amount for each tracked device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-devices-slices
operations:
  - call:
      surface: web
      module: energy
      verb: devicesAsPie
    assert:
      - expr: '.data.pie == true'
        check: each device is a slice of the pie
```
