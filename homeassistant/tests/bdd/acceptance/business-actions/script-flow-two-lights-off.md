---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the lights \"{first_light}\" and \"{second_light}\" switched off"
---

# Business Action: Start with two lights off

Switches both lights off through Settings > Tools > Actions and waits until Home Assistant reports them off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-two-lights-off
operations:
  - call:
      surface: web
      module: script-flow
      verb: turnLightsOff
    body:
      first_light: $FIRST_LIGHT
      second_light: $SECOND_LIGHT
    assert:
      - expr: '.data.off == true'
        check: "a light is not off, so the scenario would not start from the state it describes"
```
