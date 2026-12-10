---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off the fan \"{fan}\""
---

# Business Action: Switch off a fan

The fan's own dialog (its power button), which anyone in the household can use.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-switch-off-a-fan
operations:
  - call:
      surface: web
      module: tools
      verb: setFanRunning
    body:
      fan: $FAN
      on: "no"
    assert:
      - expr: '.data.done == true'
        check: the fan shows Off
```
