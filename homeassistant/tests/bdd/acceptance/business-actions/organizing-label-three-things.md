---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the label \"{label}\" on the light \"{light}\", the switch \"{switch}\" and the whole device \"{device}\""
---

# Business Action: Label a light, a switch and a device

Creates the label, then adds it from the light's and the switch's entity settings and from the device's settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-label-three-things
operations:
  - call:
      surface: web
      module: organizing
      verb: labelThree
    body:
      label: $LABEL
      light: $LIGHT
      switch: $SWITCH
      device: $DEVICE
    assert:
      - expr: '.data.onLight == true'
        check: "the light does not carry the label"
      - expr: '.data.onSwitch == true'
        check: "the switch does not carry the label"
      - expr: '.data.onDevice == true'
        check: "the device does not carry the label"
```
