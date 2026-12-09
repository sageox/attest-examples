---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation_name}\" should still turn on the lights in the area \"{area_name}\""
---

# Verification: The automation still lights the area

Switches the area's light off, runs the automation (Tools > Actions, `automation.trigger`), and reads the light as Home Assistant reports it: on again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-automation-still-lights
operations:
  - call:
      surface: web
      module: areas
      verb: automationStillLights
    body:
      name: $AUTOMATION_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.off == true'
        check: the light was off before the run
      - expr: '.data.ran == true'
        check: the automation ran
      - expr: '.data.on == true'
        check: the automation still turns on the lights in the renamed area
```
