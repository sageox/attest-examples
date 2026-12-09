---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{upstream}\" as the upstream device of \"{device}\" when reopening the energy settings"
---

# Verification: energy-accounting-upstream-kept

Reloads the energy settings, edits the device and reads its upstream device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-upstream-kept
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: upstreamOf
    body:
      device: $DEVICE
      upstream: $UPSTREAM
      shows: true
    assert:
      - expr: '.data.matches == true'
        check: the upstream device was not kept
```
