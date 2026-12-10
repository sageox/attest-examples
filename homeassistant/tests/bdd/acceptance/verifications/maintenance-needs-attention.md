---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the battery sensor \"{device}\" listed as unavailable on Maintenance"
---

# Verification: The sensor is listed as unavailable

Maintenance lists the battery sensor, and its tile reads Unavailable.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: maintenance-needs-attention
operations:
  - call:
      surface: web
      module: maintenance
      verb: needsAttention
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: Maintenance lists the sensor
      - expr: '.data.unavailable == true'
        check: Maintenance shows it needs attention (unavailable)
```
