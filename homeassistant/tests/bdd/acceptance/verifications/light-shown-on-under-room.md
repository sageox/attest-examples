---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" on under the room \"{room}\""
---

# Verification: A light is listed on, under its room

Reads the Lights dashboard that is open, block by block: the room heading,
then the lights under it. Passes when the light's tile sits in that room's
block and reads on (a brightness or "On", not "Off").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: light-shown-on-under-room
operations:
  - call:
      surface: web
      module: light
      verb: lightUnderRoom
    body:
      light: $LIGHT
      room: $ROOM
    assert:
      - expr: '.data.underRoom == true'
        check: the Lights dashboard lists the light under its room
      - expr: '.data.shownOn == true'
        check: the light's tile shows it is on
```
