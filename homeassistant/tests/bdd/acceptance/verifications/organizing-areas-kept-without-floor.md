---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the areas \"{first_area}\" and \"{second_area}\" are still listed, on no floor"
---

# Verification: The areas outlived the floor

Both areas appear in the Areas list and the registry no longer assigns them a floor.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: organizing-areas-kept-without-floor
operations:
  - call:
      surface: web
      module: organizing
      verb: areasKeptWithoutFloor
    body:
      first_area: $FIRST_AREA
      second_area: $SECOND_AREA
    assert:
      - expr: '.data.keptBoth == true'
        check: "an area disappeared with its floor"
      - expr: '.data.unassigned == true'
        check: "an area still points at the deleted floor"
```
