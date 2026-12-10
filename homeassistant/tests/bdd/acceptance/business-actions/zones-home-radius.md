---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the radius of the home zone to \"{radius}\""
---

# Business Action: Change the home zone's radius

Zones > the home zone's pencil > the Radius field > Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-home-radius
operations:
  - call:
      surface: web
      module: zones
      verb: homeRadius
    body:
      radius: $RADIUS
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new radius
```
