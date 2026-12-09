---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the automation \"{automation}\" in the room \"{room}\""
---

# Business Action: Put an automation in a room

Rename dialog > Add area, creating the room, then saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-put-in-a-room
operations:
  - call:
      surface: web
      module: automations
      verb: labelOrRoom
    body:
      automation: $AUTOMATION
      kind: "area"
      value: $ROOM
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the room of the automation
```
