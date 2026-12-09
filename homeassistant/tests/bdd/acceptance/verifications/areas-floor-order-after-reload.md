---
doc-audience: human
status: validated
aliases:
  verification:
    - "the floor \"{first_floor}\" should still come before the floor \"{second_floor}\" after the reload"
---

# Verification: The floor order survives a reload

Reads the reloaded Overview without leaving it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-floor-order-after-reload
operations:
  - call:
      surface: web
      module: areas
      verb: overviewOrder
    body:
      kind: floor
      first: $FIRST_FLOOR
      second: $SECOND_FLOOR
      how: after-reload
    assert:
      - expr: '.data.inOrder == true'
        check: the reloaded Overview keeps the floor order
```
