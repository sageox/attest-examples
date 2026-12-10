---
doc-audience: human
status: validated
aliases:
  fast:
    - "Assist has no device called \"{device}\" to control"
---

# Business Action: Assist has no such device to control

Reads Home Assistant's own list of devices and finds none with this name, so
asking Assist to control it can only be refused. A name nobody in the
household ever gave a device.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: assist-dialog-no-such-device
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: noSuchDevice
    body:
      device: $DEVICE
    assert:
      - expr: '.data.absent == true'
        check: Home Assistant has no device by that name, so Assist cannot control one
```
