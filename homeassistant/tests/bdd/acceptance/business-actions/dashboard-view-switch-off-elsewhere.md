---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off the light \"{light}\" from the Lights page on their own screen"
---

# Business Action: Switch a light off from another screen

Another person, on their own screen, uses the light's switch on the Lights page.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-switch-off-elsewhere
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: switchOffElsewhere
    body:
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the light reads Off on their screen
```
