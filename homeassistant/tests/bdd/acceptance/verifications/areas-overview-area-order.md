---
doc-audience: human
status: validated
aliases:
  verification:
    - "the Overview should list the area \"{first_area}\" before the area \"{second_area}\""
---

# Verification: The Overview follows the area order

Opens the Overview and reads its area cards in the order drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-overview-area-order
operations:
  - call:
      surface: web
      module: areas
      verb: overviewOrder
    body:
      kind: area
      first: $FIRST_AREA
      second: $SECOND_AREA
      how: open
    assert:
      - expr: '.data.inOrder == true'
        check: the Overview shows the first area before the second
```
