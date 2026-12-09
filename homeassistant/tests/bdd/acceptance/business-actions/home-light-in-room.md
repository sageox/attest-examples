---
doc-audience: human
status: validated
aliases:
  fast:
    - "the light \"{light}\" is in the room \"{room}\""
---

# Business Action: The light is in the room

Makes sure the light is in the room, putting it there from its page in Settings if it is not.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-light-in-room
operations:
  - call:
      surface: web
      module: overview
      verb: lightInRoom
    body:
      light: $LIGHT
      room: $ROOM
    assert:
      - expr: '.data.placed == true'
        check: the light is in the room before the scenario goes on
```
