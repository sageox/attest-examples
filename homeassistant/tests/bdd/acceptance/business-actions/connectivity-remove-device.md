---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the device \"{device}\" from the network \"{network}\""
---

# Business Action: Remove a device from its network

The device page > Remove > Remove a working device. The device's own button is held
on the mock-hardware page first, as a person presses it when Home Assistant asks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-remove-device
operations:
  - call:
      surface: web
      module: connectivity
      verb: removeDevice
    body:
      device: $DEVICE
      network: $NETWORK
    assert:
      - expr: '.data.held == true'
        check: the device's button was held
      - expr: '.data.removed == true'
        check: Home Assistant reports the device removed from the network
```
