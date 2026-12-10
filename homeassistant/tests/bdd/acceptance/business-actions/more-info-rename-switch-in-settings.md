---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the switch \"{old_name}\" to \"{new_name}\""
---

# Business Action: Rename the switch in its settings

Types the new name (keeping this run's tag) in the open settings; nothing is saved yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-rename-switch-in-settings
operations:
  - call:
      surface: web
      module: more-info
      verb: renameInSettings
    body:
      from: $OLD_NAME
      to: $NEW_NAME
    assert:
      - expr: '.data.typed == true'
        check: the new name is in the name field
```
