---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the radius of the zone \"{zone_name}\" to \"{radius}\""
---

# Business Action: Change a zone's radius

Opens the zone, types the new radius in meters, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-change-the-radius
operations:
  - call:
      surface: web
      module: zones
      verb: changeRadius
    body:
      name: $ZONE_NAME
      radius: $RADIUS
    assert:
      - expr: '.data.saved == true'
        check: the change was saved
```
