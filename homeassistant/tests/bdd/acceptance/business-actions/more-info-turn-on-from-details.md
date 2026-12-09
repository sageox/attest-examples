---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the \"{device}\" from its details"
---

# Business Action: Turn a device on from its details

Opens the device's details (Settings > Entities, its row) and presses its power button, unless it is on already.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-turn-on-from-details
operations:
  - call:
      surface: web
      module: more-info
      verb: turnOnFromDetails
    body:
      device: $DEVICE
    assert:
      - expr: '.data.on == true'
        check: Home Assistant reports the device on
```
