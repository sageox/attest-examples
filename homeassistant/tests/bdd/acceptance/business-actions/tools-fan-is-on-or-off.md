---
doc-audience: human
status: validated
aliases:
  fast:
    - "the fan \"{fan}\" is {fan_state}"
---

# Business Action: A fan is running, or not

Sets the starting point (`on` or `off`) from the fan's own dialog, its power button, the way anyone in the household can. Only acts when the fan is not already that way.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: tools-fan-is-on-or-off
operations:
  - call:
      surface: web
      module: tools
      verb: setFanRunning
    body:
      fan: $FAN
      on: $FAN_STATE
    assert:
      - expr: '.data.done == true'
        check: the fan starts the scenario the way the step says
```
