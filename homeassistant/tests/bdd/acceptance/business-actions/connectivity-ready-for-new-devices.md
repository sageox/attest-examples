---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the network \"{network}\" and it is ready for new devices"
---

# Business Action: A network is set up and a new device is waiting to join

Sets the network up if needed, then puts a new light in pairing mode on the mock
Zigbee network, as a person does before adding it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-ready-for-new-devices
operations:
  - call:
      surface: web
      module: connectivity
      verb: readyForNewDevices
    body:
      network: $NETWORK
    assert:
      - expr: '.data.setUp == true'
        check: the network is set up in Home Assistant
      - expr: '.data.waiting == true'
        check: a new device is in pairing mode
```
