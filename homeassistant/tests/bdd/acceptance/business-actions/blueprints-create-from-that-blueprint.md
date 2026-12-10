---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an automation from that blueprint for the \"{device}\""
---

# Business Action: Create an automation from the imported blueprint

The blueprint's row menu > Create automation opens its form; the entity it asks for first is picked by the name the owner sees.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-create-from-that-blueprint
operations:
  - call:
      surface: web
      module: automations
      verb: createFromImported
    body:
      device: $DEVICE
    assert:
      - expr: '.data.editing == true'
        check: the blueprint form opened
      - expr: '.data.chosen == true'
        check: the entity is chosen
```
