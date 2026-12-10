---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off the \"{light}\""
---

# Business Action: Switch off a light

Uses the light's own switch on the dashboard that is open, and waits until
the light reads Off there.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-switch-off-a-light
operations:
  - call:
      surface: web
      module: dashboards
      verb: switchOff
    body:
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the light reads Off after the owner switched it off
```
