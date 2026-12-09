---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has areas named \"{first_area}\" and \"{second_area}\" listed with \"{earlier_area}\" first"
---

# Business Action: Two areas in order

Creates the two areas with no floor (per-run tags) and checks Home Assistant lists them in that order.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: areas-areas-in-order
operations:
  - call:
      surface: web
      module: areas
      verb: areasInOrder
    body:
      first: $FIRST_AREA
      second: $SECOND_AREA
      earlier: $EARLIER_AREA
    assert:
      - expr: '.data.inOrder == true'
        check: the areas are listed in the order created
```
