---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{light}\" should be running the effect \"{effect}\" in Home Assistant"
---

# Verification: The light runs the effect

Reads the light in Home Assistant: on, running the effect.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-light-effect
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: lightEffect
    body:
      light: $LIGHT
      effect: $EFFECT
    assert:
      - expr: '.data.running == true'
        check: the light runs the effect picked on its tile
```
