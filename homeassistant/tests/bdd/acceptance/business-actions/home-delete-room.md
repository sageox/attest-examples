---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the room \"{room}\""
---

# Business Action: Delete a room

The room's page in Settings > its menu > Delete, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-delete-room
operations:
  - call:
      surface: web
      module: overview
      verb: deleteRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.deleted == true'
        check: the room is gone
```
