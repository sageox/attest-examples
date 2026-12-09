---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes the lights out of the room again"
---

# Business Action: Take the lights out of the room again

Clears the room of each light the scenario moved, from its page in Settings, leaving the lights as they were found.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-take-lights-out
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: takeLightsOut
    assert:
      - expr: '.data.out == true'
        check: the lights are back outside every room
```
