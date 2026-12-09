---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has turned off the \"{first}\", the \"{second}\" and the \"{third}\" with real commands"
---

# Business Action: Start with three lights off

Tools > Actions: **Light: Turn off** for each light, each waited for. The state each had before is kept, so the scenario can put it back.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-lights-off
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
        check: every light is off before the scenario goes on
```
