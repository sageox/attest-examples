---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the \"{first}\", the \"{second}\" and the \"{third}\" with real commands"
---

# Business Action: Turn three lights off

Tools > Actions: **Light: Turn off** for each light, each waited for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-lights-off
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: commandLights
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
      state: "off"
    assert:
      - expr: '.data.done == true'
        check: every light went off
```
