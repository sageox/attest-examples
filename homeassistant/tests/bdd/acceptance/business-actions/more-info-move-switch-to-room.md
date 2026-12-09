---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the switch to the room \"{room}\""
---

# Business Action: Move the switch to another room

Picks the room in the open settings' area field; nothing is saved yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-move-switch-to-room
operations:
  - call:
      surface: web
      module: more-info
      verb: roomInSettings
    body:
      room: $ROOM
    assert:
      - expr: '.data.picked == true'
        check: the area field shows the room picked
```
