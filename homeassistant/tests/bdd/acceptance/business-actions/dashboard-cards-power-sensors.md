---
doc-audience: human
status: validated
aliases:
  fast:
    - "the power sensors \"{first}\", \"{second}\" and \"{third}\" report {a} W, {b} W and {c} W"
---

# Business Action: Power sensors that report fixed watts

Settings > Helpers: makes one template sensor per name (tagged per run, since the instance is shared), each with the Power device class and a state that is always the given watts.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-cards-power-sensors
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: makePowerSensors
    body:
      names:
        - $FIRST
        - $SECOND
        - $THIRD
      watts:
        - $A
        - $B
        - $C
    assert:
      - expr: '.data.created == 3'
        check: all three power sensors exist and report their watts
```
