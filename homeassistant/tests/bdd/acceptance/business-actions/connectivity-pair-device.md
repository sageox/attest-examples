---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a new device named \"{device}\" to the network \"{network}\""
---

# Business Action: Add a new device to a network

The network's own Add device page: the waiting device joins, Home Assistant
interviews it, and the person names it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-pair-device
operations:
  - call:
      surface: web
      module: connectivity
      verb: pairDevice
    body:
      network: $NETWORK
      device: $DEVICE
    assert:
      - expr: '.data.paired == true'
        check: the new device joined and kept the name it was given
```
