---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the light group \"{group}\""
---

# Business Action: Delete the light group

The group's details > Settings > Delete, confirmed: the group helper is gone and
its lights stay as they are.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: light-delete-light-group
operations:
  - call:
      surface: web
      module: light
      verb: deleteLightGroup
    body:
      group: $GROUP
    assert:
      - expr: '.data.deleted == true'
        check: the light group made for the scenario is gone again
```
