---
doc-audience: human
status: validated
aliases:
  verification:
    - "the switch \"{switch_name}\" should still be in the room \"{room}\" after the reload"
---

# Verification: The room holds after a reload

After the page reloaded, Home Assistant still files the switch under the room.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-switch-room-after-reload
operations:
  - call:
      surface: web
      module: more-info
      verb: roomAfterReload
    body:
      name: $SWITCH_NAME
      room: $ROOM
    assert:
      - expr: '.data.inRoom == true'
        check: the switch is still in the room after a reload
```
