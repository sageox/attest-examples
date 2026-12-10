---
doc-audience: human
status: validated
aliases:
  verification:
    - "the area \"{first_area}\" should still come before the area \"{second_area}\" after the reload"
---

# Verification: The area order survives a reload

Reads the reloaded Overview without leaving it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-area-order-after-reload
operations:
  - call:
      surface: web
      module: areas
      verb: overviewOrder
    body:
      kind: area
      first: $FIRST_AREA
      second: $SECOND_AREA
      how: after-reload
    assert:
      - expr: '.data.inOrder == true'
        check: the reloaded Overview keeps the area order
```
