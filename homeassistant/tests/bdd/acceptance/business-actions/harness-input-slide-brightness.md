---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} slides the brightness of the \"{light}\" to {percent}% on its tile card"
---

# Business Action: Slide a light's brightness

Drags the brightness slider on the light's tile card from where it is to the
value, with a real mouse.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-slide-brightness
operations:
  - call:
      surface: web
      module: harness-input
      verb: slideBrightness
    body:
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.reached == true'
        check: the slider shows the brightness the person slid it to
```
