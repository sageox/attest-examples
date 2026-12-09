---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the rooms \"{first}\" and \"{second}\" and their sensors again"
---

# Business Action: Remove the rooms this run made

Each room is deleted from its own page, then its two sensors from their settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: climate-remove-rooms
operations:
  - call:
      surface: web
      module: climate
      verb: removeRoom
    body:
      room: $FIRST
    assert:
      - expr: '.data.removed == true'
        check: the first room and its sensors are gone
  - call:
      surface: web
      module: climate
      verb: removeRoom
    body:
      room: $SECOND
    assert:
      - expr: '.data.removed == true'
        check: the second room and its sensors are gone
```
