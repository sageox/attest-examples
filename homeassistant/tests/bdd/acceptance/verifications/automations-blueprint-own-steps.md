---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see, after reopening it, that the automation turns on the \"{light}\" when the \"{sensor}\" detects motion"
---

# Verification: The automation shows the blueprint's steps as its own

Reopens the automation: no blueprint form any more, but its own trigger (motion detected on the sensor) and action (turning on the light), each naming the entity chosen in the blueprint.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-blueprint-own-steps
operations:
  - call:
      surface: web
      module: automations
      verb: ownSteps
    body:
      trigger: "State changed from Clear to Detected"
      sensor: $SENSOR
      action: "Turn on the light"
      light: $LIGHT
    assert:
      - expr: '.data.blueprintGone == true'
        check: the automation no longer depends on the blueprint form
      - expr: '.data.triggerShown == true'
        check: its trigger is motion on the chosen sensor
      - expr: '.data.actionShown == true'
        check: its action turns on the chosen light
```
