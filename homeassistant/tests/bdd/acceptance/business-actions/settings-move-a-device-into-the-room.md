---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the \"{device_name}\" device into that room"
---

# Business Action: Move a device into the room

Opens the device, picks the room in its settings and saves, the way an owner
tidies up after setting things up. Only this scenario moves the demo device it
names.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-move-a-device-into-the-room
operations:
  - call:
      surface: web
      module: settings
      verb: moveDeviceToArea
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.moved == true'
        check: the device page shows the room it was moved into
```
