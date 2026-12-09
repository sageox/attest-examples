---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a device named \"{device}\" on the network \"{network}\" that has stopped reporting"
---

# Business Action: A device has stopped reporting

The home's Z-Wave network starts from its first day, then the device is unplugged
(mock-hardware page); the controller finds it silent and Home Assistant marks it dead.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-stopped-reporting
operations:
  - call:
      surface: web
      module: connectivity
      verb: stoppedReporting
    body:
      device: $DEVICE
      network: $NETWORK
    assert:
      - expr: '.data.freshHome == true'
        check: the network and Home Assistant start from the first day
      - expr: '.data.unplugged == true'
        check: the device stopped answering
      - expr: '.data.dead == true'
        check: Home Assistant shows the device as dead
```
