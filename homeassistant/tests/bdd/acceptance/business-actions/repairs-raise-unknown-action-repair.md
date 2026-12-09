---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant has raised a repair because the automation \"{automation_name}\" uses an unknown action"
---

# Business Action: A repair for an automation with an unknown action

An automation (named with a per-run tag) whose only step calls an action no
integration provides. It saves; running it (Run actions) fails, and Home
Assistant raises a repair it can fix: "<name> uses an unknown action".

```yaml runspec=fast
version: 2
source:
  kind: action
  id: repairs-raise-unknown-action-repair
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
      module: repairs
      verb: pasteUnknownAction
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.pasted == true'
        check: the automation YAML was pasted
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
  - call:
      surface: web
      module: automations
      verb: run
    assert:
      - expr: '.data.started == true'
        check: the automation was run
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "automation"
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.listed == true'
        check: Home Assistant raised the repair
```
