---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that sets its brightness with a variable"
---

# Business Action: Have an automation that uses a variable

A saved automation with an automation-level variable (porch_brightness: 40): at sunset it turns on the Entrance light at that brightness, then waits a second.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-editor-have-an-automation-with-a-variable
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
      verb: pasteAutomation
    body:
      name: $AUTOMATION_NAME
      start: "sunset"
      does: "turn on"
      device: "Entrance Color + White Lights"
      withVariable: "yes"
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the automation
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
