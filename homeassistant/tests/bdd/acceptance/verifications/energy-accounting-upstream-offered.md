---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be offered \"{upstream}\" as the upstream device while adding \"{device}\""
---

# Verification: energy-accounting-upstream-offered

Add device: the upstream list offers the device already added.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-upstream-offered
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: upstreamChoices
    body:
      device: $DEVICE
      upstream: $UPSTREAM
      offered: true
    assert:
      - expr: '.data.matches == true'
        check: the added device was not offered as an upstream device
```
