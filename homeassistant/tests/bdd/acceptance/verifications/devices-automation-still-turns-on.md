---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation_name}\" should still turn on the \"{light}\""
---

# Verification: The automation still turns on the light

Switches the light off (Settings > Tools > Actions), runs the automation the same way, and reads the light's state in Home Assistant.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-automation-still-turns-on
operations:
  - call:
      surface: web
      module: devices
      verb: automationStillTurnsOn
    body:
      name: $AUTOMATION_NAME
      light: $LIGHT
    assert:
      - expr: '.data.off == true'
        check: the light was off before the automation ran
      - expr: '.data.ran == true'
        check: the automation ran
      - expr: '.data.on == true'
        check: the automation turned the light on
```
