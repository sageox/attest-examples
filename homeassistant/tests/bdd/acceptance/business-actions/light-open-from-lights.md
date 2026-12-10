---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the light \"{light}\" from the Lights dashboard"
---

# Business Action: Open a light from the Lights dashboard

Presses the light's tile on the Lights dashboard, which opens its details.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: light-open-from-lights
operations:
  - call:
      surface: web
      module: light
      verb: openFromLights
    body:
      light: $LIGHT
    assert:
      - expr: '.data.opened == true'
        check: the light's details opened from its tile
```
