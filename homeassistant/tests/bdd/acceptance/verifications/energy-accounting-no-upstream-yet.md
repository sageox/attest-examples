---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find nothing to choose as the upstream device while adding \"{device}\" to an empty list of devices"
---

# Verification: energy-accounting-no-upstream-yet

Add device with no device added yet: the upstream list offers nothing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-no-upstream-yet
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: upstreamChoices
    body:
      device: $DEVICE
      offered: false
    assert:
      - expr: '.data.matches == true'
        check: the upstream list offered a device that was never added
```
