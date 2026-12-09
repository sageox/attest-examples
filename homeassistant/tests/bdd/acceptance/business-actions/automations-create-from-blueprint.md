---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an automation from the \"{blueprint}\" blueprint"
---

# Business Action: Create an automation from a blueprint

Create automation lists the installed blueprints next to "Create new automation"; picking one opens its form.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-create-from-blueprint
operations:
  - call:
      surface: web
      module: automations
      verb: createFromBlueprint
    body:
      blueprint: $BLUEPRINT
    assert:
      - expr: '.data.editing == true'
        check: the blueprint form opened
```
