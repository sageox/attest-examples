---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that turns on the \"{device}\" when the \"{button}\" button is pressed"
---

# Business Action: Have an automation that turns something on at a button press

A saved automation: the "Button pressed" trigger on the named button, then turns the device on. Pasted as YAML; the name gets a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-editor-have-a-button-automation-that-turns-on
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
      does: "turn on"
      device: $DEVICE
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
