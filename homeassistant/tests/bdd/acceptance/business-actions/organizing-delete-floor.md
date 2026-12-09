---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the floor \"{floor}\""
---

# Business Action: Delete a floor

Areas, the floor's menu, Delete, confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-delete-floor
operations:
  - call:
      surface: web
      module: organizing
      verb: deleteFloor
    body:
      floor: $FLOOR
    assert:
      - expr: '.data.deleted == true'
        check: "the floor is still in the registry"
```
