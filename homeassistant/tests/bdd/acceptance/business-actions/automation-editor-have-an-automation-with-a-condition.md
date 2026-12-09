---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that opens the \"{device}\" when the \"{button}\" button is pressed, but only while the \"{gate}\" is on"
---

# Business Action: Have an automation that only runs while something is on

A saved automation with one state condition: the gate device must be on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-editor-have-an-automation-with-a-condition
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
      start: "button"
      button: $BUTTON
      does: "open"
      device: $DEVICE
      onlyWhileOn: $GATE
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
