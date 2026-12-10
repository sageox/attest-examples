---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the battery sensor \"{device}\" with its battery level instead of unavailable on Maintenance"
---

# Verification: The sensor no longer needs attention

On a freshly opened Maintenance, the sensor's tile reads its battery level, not Unavailable.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: maintenance-no-longer-attention
operations:
  - call:
      surface: web
      module: maintenance
      verb: noLongerNeedsAttention
    body:
      device: $DEVICE
    assert:
      - expr: '.data.fine == true'
        check: Maintenance shows the battery level again, nothing to fix
```
