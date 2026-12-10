---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks for the device \"{device}\" among what Home Assistant found on the network by \"{method}\""
---

# Business Action: Look for a device among what was found

Settings > System > Network, then the method's browser, to look for the device.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-discovery-look-for-device
operations:
  - call:
      surface: web
      module: network-discovery
      verb: openBrowser
    body:
      method: $METHOD
      device: $DEVICE
    assert:
      - expr: '.data.arrived == true'
        check: the method's browser opened
```
