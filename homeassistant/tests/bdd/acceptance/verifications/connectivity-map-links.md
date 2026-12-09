---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how the devices of the network \"{network}\" connect to each other"
---

# Verification: The map shows how the devices connect

Every device is on the map, linked to the controller, some through another device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-map-links
operations:
  - call:
      surface: web
      module: connectivity
      verb: mapLinks
    assert:
      - expr: '.data.connected == true'
        check: the map draws the links between devices
      - expr: '.data.meshShown == true'
        check: a device reached through another device shows that route
```
