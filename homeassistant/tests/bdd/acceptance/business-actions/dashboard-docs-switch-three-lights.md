---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the lights \"{first}\", \"{second}\" and \"{third}\" {state} from the dashboard \"{title}\""
---

# Business Action: dashboard-docs-switch-three-lights

Presses each light's own tile icon on the dashboard until Home Assistant reports it in that state.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-switch-three-lights
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: lightsTo
    body:
      title: $TITLE
      first: $FIRST
      second: $SECOND
      third: $THIRD
      state: $STATE
    assert:
      - expr: '.data.done == true'
        check: every light reached the state
```
