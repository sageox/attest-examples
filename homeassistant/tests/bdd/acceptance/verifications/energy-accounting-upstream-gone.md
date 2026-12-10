---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that \"{device}\" no longer has \"{upstream}\" as its upstream device"
---

# Verification: energy-accounting-upstream-gone

Edits the device and reads that its upstream field is empty.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-upstream-gone
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: upstreamOf
    body:
      device: $DEVICE
      upstream: $UPSTREAM
      shows: false
    assert:
      - expr: '.data.matches == true'
        check: the device still points at a device that was removed
```
