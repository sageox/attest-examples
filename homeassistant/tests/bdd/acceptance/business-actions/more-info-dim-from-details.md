---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} dims the \"{device}\" to {percent} percent from its details"
---

# Business Action: Dim a light from its details

Takes hold of the brightness slider in the light's details and steps it to the percent with the keyboard, the way a slider allows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-dim-from-details
operations:
  - call:
      surface: web
      module: more-info
      verb: dimFromDetails
    body:
      device: $DEVICE
      percent: $PERCENT
    assert:
      - expr: '.data.matches == true'
        check: Home Assistant reports the light at that brightness
```
