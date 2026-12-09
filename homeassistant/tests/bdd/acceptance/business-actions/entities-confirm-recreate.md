---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} confirms the new entity IDs"
---

# Business Action: Confirm the new entity IDs

Presses Update in the open Recreate entity IDs dialog and waits for the new ID in Home Assistant.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-confirm-recreate
operations:
  - call:
      surface: web
      module: entities
      verb: confirmRecreate
    assert:
      - expr: '.data.changed == true'
        check: the entity ID now follows the new name
```
