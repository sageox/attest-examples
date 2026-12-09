---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves an automation named \"{automation}\" that turns on the \"{light}\" when \"{sensor}\" rises above {above}"
---

# Business Action: Save an automation that reacts to a threshold

A Numeric state trigger (above the threshold), then turn on. Saved while the sensor may already be past it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-save-a-threshold-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "above"
      light: $LIGHT
      sensor: $SENSOR
      above: $ABOVE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
