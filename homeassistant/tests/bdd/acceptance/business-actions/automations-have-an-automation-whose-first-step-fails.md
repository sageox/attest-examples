---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" whose first step asks the thermostat for a temperature it cannot reach and whose next step turns off the \"{light}\""
---

# Business Action: Have an automation whose first step fails

A saved automation of two steps. The first asks the demo thermostat for 1000 °C, which Home Assistant refuses when the step runs; the second turns off the named light.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-have-an-automation-whose-first-step-fails
operations:
  - call:
      surface: web
      module: automations
      verb: createNew
    assert:
      - expr: '.data.editing == true'
        check: the empty automation editor opened
  - call:
      surface: web
      module: automations
      verb: switchToYaml
    assert:
      - expr: '.data.yaml == true'
        check: the YAML editor is showing
  - call:
      surface: web
      module: automations
      verb: pasteFailingThenLightOff
    body:
      name: $AUTOMATION_NAME
      light: $LIGHT
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the pasted YAML
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
