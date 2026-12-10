---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the zones \"{first}\" and \"{second}\" again"
---

# Business Action: Remove the zones this scenario made

Deletes the two zones this scenario made (Settings > Zones, edit, Delete), so other scenarios see the home's own zones only.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: map-remove-two-zones
operations:
  - call:
      surface: web
      module: map
      verb: removeZone
    body:
      name: $FIRST
    assert:
      - expr: '.data.removed == true'
        check: the first zone is gone
  - call:
      surface: web
      module: map
      verb: removeZone
    body:
      name: $SECOND
    assert:
      - expr: '.data.removed == true'
        check: the second zone is gone
```
