---
doc-audience: human
status: validated
aliases:
  verification:
    - "History should still show only the \"{type}\" sensors \"{first}\" and \"{second}\" in the room \"{room}\", without \"{left}\", after coming back"
---

# Verification: History came back narrowed the same way

The sources pane still holds the room and the type, and the charts draw the two sensors but not the lamp.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-still-narrowed
operations:
  - call:
      surface: web
      module: history
      verb: stillNarrowed
    body:
      room: $ROOM
      first: $FIRST
      second: $SECOND
      left: $LEFT
    assert:
      - expr: '.data.roomKept == true'
        check: History still shows the room
      - expr: '.data.typeKept == true'
        check: History still filters to the type
      - expr: '.data.rowsKept == true'
        check: History still draws the sensors and leaves the lamp out
```
