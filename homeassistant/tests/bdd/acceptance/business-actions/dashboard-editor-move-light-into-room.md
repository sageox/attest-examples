---
doc-audience: human
status: validated
aliases:
  primary:
    - "the light \"{light}\" is moved into the room \"{room}\""
---

# Business Action: A light is moved into the room

From the light's page in Settings, puts it in the room on the floor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-move-light-into-room
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: moveLightIntoRoom
    body:
      light: $LIGHT
      room: $ROOM
    assert:
      - expr: '.data.placed == true'
        check: the light is in the room
```
