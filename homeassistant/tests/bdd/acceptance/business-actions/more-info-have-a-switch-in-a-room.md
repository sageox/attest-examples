---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a switch named \"{switch_name}\" in the room \"{room}\""
---

# Business Action: A switch of this run's own, in a room

Makes a Toggle helper (Settings > Helpers > Create helper > Toggle) named with a per-run tag, and puts it in the room from its own settings. Renaming a demo device would rename it under every other scenario; this switch belongs to this run only.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-a-switch-in-a-room
operations:
  - call:
      surface: web
      module: more-info
      verb: createToggle
    body:
      name: $SWITCH_NAME
      room: $ROOM
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the switch
      - expr: '.data.inRoom == true'
        check: the switch is in the room
```
