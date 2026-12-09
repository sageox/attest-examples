---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan changes the device type of the plug \"{name}\" to \"{to}\""
---

# Business Action: Change the device type of a switch

Change the device type of a switch. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-change-device-type
operations:
  - call:
      surface: web
      module: voice-presence
      verb: changeDeviceType
    body:
      name: $NAME
      to: $TO
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the new device
```
