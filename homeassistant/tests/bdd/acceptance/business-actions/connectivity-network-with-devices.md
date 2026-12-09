---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the network \"{network}\" with several devices"
---

# Business Action: A mesh network with several devices

The home's mock Z-Wave network as on its first day: a lock, a sensor, two plugs and
switches, one reached only through another, one out of range.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-network-with-devices
operations:
  - call:
      surface: web
      module: connectivity
      verb: zwaveHome
    assert:
      - expr: '.data.reset == true'
        check: the mock network is back to its first day
      - expr: '.data.setUp == true'
        check: Home Assistant has the network and sees its devices
```
