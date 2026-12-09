---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{device}\" among the tracked individual devices"
---

# Verification: The device is tracked

On freshly opened energy settings, the individual devices list the device by its display name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-device-tracked
operations:
  - call:
      surface: web
      module: energy
      verb: deviceTracked
    body:
      device: $DEVICE
    assert:
      - expr: '.data.tracked == true'
        check: the device is tracked
```
