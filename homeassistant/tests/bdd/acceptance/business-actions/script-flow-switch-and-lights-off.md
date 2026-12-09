---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the \"{switch}\" switch and the lights \"{first_light}\" and \"{second_light}\" switched off"
---

# Business Action: Start from a known off state

Switches the named switch and both lights off through Settings > Tools > Actions and waits until Home Assistant reports them off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-switch-and-lights-off
operations:
  - call:
      surface: web
      module: script-flow
      verb: turnOff
    body:
      switch: $SWITCH
      first_light: $FIRST_LIGHT
      second_light: $SECOND_LIGHT
    assert:
      - expr: '.data.off == true'
        check: "a device is not off, so the scenario would not start from the state it describes"
```
