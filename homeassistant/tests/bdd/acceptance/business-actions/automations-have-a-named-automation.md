---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\""
---

# Business Action: Have a saved automation

Creates and saves an automation the quick way an owner often does: a complete YAML automation (sunset turns on the kitchen lights) pasted into a new automation. The name gets a per-run tag. Exports the
automation's id as AUTOMATION_ID for a step another persona takes.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-have-a-named-automation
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
      verb: pasteNamed
    body:
      name: $AUTOMATION_NAME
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
    exports:
      AUTOMATION_ID: '.data.id'
```
