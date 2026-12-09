---
doc-audience: human
status: validated
aliases:
  verification:
    - "the Overview should list the floor \"{first_floor}\" before the floor \"{second_floor}\""
---

# Verification: The Overview follows the floor order

Opens the Overview and reads its floor headings in the order drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-overview-floor-order
operations:
  - call:
      surface: web
      module: areas
      verb: overviewOrder
    body:
      kind: floor
      first: $FIRST_FLOOR
      second: $SECOND_FLOOR
      how: open
    assert:
      - expr: '.data.inOrder == true'
        check: the Overview shows the first floor before the second
```
