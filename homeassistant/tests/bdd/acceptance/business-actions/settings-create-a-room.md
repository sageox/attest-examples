---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates the room \"{room_name}\""
---

# Business Action: Create a room

Settings > Areas, labels & zones > Add > Create area, naming it. The driver
appends a short tag to the name, so a room left by an earlier run can never
satisfy the checks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-create-a-room
operations:
  - call:
      surface: web
      module: settings
      verb: createArea
    body:
      name: $ROOM_NAME
    assert:
      - expr: '.data.created == true'
        check: the new room is listed in Areas
```
