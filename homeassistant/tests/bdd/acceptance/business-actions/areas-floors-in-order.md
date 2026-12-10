---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has floors named \"{first_floor}\" and \"{second_floor}\", each with a room, listed with \"{earlier_floor}\" first"
---

# Business Action: Two floors in order

Creates the two floors (per-run tags), each with a room of its own so the Overview draws them, and checks Home Assistant lists them in that order.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: areas-floors-in-order
operations:
  - call:
      surface: web
      module: areas
      verb: floorsInOrder
    body:
      first: $FIRST_FLOOR
      second: $SECOND_FLOOR
      earlier: $EARLIER_FLOOR
    assert:
      - expr: '.data.inOrder == true'
        check: the floors are listed in the order created
```
