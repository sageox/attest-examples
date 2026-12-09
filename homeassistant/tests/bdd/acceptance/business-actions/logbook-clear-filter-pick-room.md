---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears that filter and narrows Activity to the room \"{room}\""
---

# Business Action: Clear the cause filter, then narrow Activity to a room

Unticks Automations under "Triggered by", then Add target > Areas > the room.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-clear-filter-pick-room
operations:
  - call:
      surface: web
      module: logbook
      verb: clearCauseAndPickRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.cleared == true'
        check: Activity shows every cause again
      - expr: '.data.picked == true'
        check: Activity narrowed down to the room
```
