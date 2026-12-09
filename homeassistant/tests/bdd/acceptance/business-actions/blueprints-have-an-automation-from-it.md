---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation_name}\" made from that blueprint for the \"{device}\""
---

# Business Action: Have an automation made from the imported blueprint

Creates an automation from the blueprint for the entity, saves it, then renames it (with a per-run tag) from the editor menu.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-have-an-automation-from-it
operations:
  - call:
      surface: web
      module: automations
      verb: automationFromImported
    body:
      device: $DEVICE
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
      - expr: '.data.renamed == true'
        check: the new name was saved
```
