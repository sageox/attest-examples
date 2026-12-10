---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has these devices switched on: \"{devices}\""
---

# Business Action: Switch devices on

Switches the comma-separated devices on through Settings > Tools > Actions and waits for Home Assistant to report them on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-devices-switched-on
operations:
  - call:
      surface: web
      module: organizing
      verb: switchedOn
    body:
      devices: $DEVICES
    assert:
      - expr: '.data.on == true'
        check: "a device is not on, so the scenario would not start from the state it describes"
```
