---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the blueprint"
---

# Business Action: Delete the blueprint

The blueprint's row menu > Delete blueprint.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-delete-the-blueprint
operations:
  - call:
      surface: web
      module: automations
      verb: deleteBlueprint
    assert:
      - expr: '.data.chosen == true'
        check: Delete blueprint was chosen
```
