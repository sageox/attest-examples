---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that opens the \"{device}\" at sunset"
---

# Business Action: Have an automation that opens something at sunset

A saved automation: at sunset, open the device. Pasted as YAML; the name gets a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-list-have-a-sunset-automation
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
      does: "open"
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
