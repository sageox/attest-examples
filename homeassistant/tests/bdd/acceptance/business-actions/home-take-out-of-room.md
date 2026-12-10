---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes the device \"{device}\" out of its room again"
---

# Business Action: Take a device out of its room

Opens the device's page in Settings, clears its room and presses Update, so the device ends where the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-take-out-of-room
operations:
  - call:
      surface: web
      module: overview
      verb: takeOutOfRoom
    body:
      device: $DEVICE
    assert:
      - expr: '.data.noRoom == true'
        check: the device is back outside every room
```
