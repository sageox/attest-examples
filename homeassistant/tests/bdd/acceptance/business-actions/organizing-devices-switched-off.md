---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has these devices switched off: \"{devices}\""
---

# Business Action: Switch devices off

Switches the comma-separated devices off through Settings > Tools > Actions and waits for Home Assistant to report them off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-devices-switched-off
operations:
  - call:
      surface: web
      module: organizing
      verb: switchedOff
    body:
      devices: $DEVICES
    assert:
      - expr: '.data.off == true'
        check: "a device is not off, so the scenario would not start from the state it describes"
```
