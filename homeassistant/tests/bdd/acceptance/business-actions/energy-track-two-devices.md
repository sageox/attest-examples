---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} tracks \"{first_meter}\" as the device \"{first}\" and \"{second_meter}\" as the device \"{second}\" on the Energy dashboard"
---

# Business Action: Two devices tracked by their meters

Settings > Dashboards > Energy > Add device, twice: each meter with its display name. The settings start empty and are cleared at the end.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-track-two-devices
operations:
  - call:
      surface: web
      module: energy
      verb: clearAll
    assert:
      - expr: '.data.cleared == true'
        check: the energy settings start empty
  - call:
      surface: web
      module: energy
      verb: addSource
    body:
      kind: device
      meter: $FIRST_METER
      name: $FIRST
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the first device
  - call:
      surface: web
      module: energy
      verb: addSource
    body:
      kind: device
      meter: $SECOND_METER
      name: $SECOND
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the second device
```
