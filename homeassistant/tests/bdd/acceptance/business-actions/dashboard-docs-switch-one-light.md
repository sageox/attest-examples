---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the light \"{light}\" {state} from the dashboard \"{title}\""
---

# Business Action: dashboard-docs-switch-one-light

Presses the light's own tile icon on the dashboard until Home Assistant reports the light in that state; it does not reload a dashboard that is already open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-switch-one-light
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: lightsTo
    body:
      title: $TITLE
      lights: $LIGHT
      state: $STATE
    assert:
      - expr: '.data.done == true'
        check: the light reached the state
```
