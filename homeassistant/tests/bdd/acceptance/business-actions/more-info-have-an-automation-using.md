---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that uses the \"{device}\""
---

# Business Action: An automation that uses the device

A new automation (Automations > Create automation, in YAML) that switches the device on at sunset, saved under the name with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-an-automation-using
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
      module: more-info
      verb: pasteAutomationUsing
    body:
      name: $AUTOMATION_NAME
      device: $DEVICE
    assert:
      - expr: '.data.pasted == true'
        check: the editor took the automation
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
