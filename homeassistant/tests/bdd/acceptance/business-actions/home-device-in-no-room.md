---
doc-audience: human
status: validated
aliases:
  fast:
    - "the device \"{device}\" is not in any room"
---

# Business Action: The device is in no room

Makes sure the device starts outside every room: if an earlier run left it in one, its room is cleared from its page in Settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-device-in-no-room
operations:
  - call:
      surface: web
      module: overview
      verb: deviceInNoRoom
    body:
      device: $DEVICE
    assert:
      - expr: '.data.noRoom == true'
        check: the device starts outside every room
```
