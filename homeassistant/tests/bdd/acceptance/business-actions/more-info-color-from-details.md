---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the color of the \"{device}\" to {color} from its details"
---

# Business Action: Color a light from its details

Shows the color wheel in the light's details and drags from its white center out toward the color.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-color-from-details
operations:
  - call:
      surface: web
      module: more-info
      verb: colorFromDetails
    body:
      device: $DEVICE
      color: $COLOR
    assert:
      - expr: '.data.matches == true'
        check: Home Assistant reports the light in that color
```
