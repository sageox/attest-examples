---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the battery reading the short name \"{entity_name}\""
---

# Business Action: Give the battery reading a short name

Renames only the entity, in its own settings, to a short name without the device in it. Since 2026.11 Home Assistant adds the device as context wherever the reading is shown.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-name-the-battery-reading
operations:
  - call:
      surface: web
      module: settings
      verb: nameEntity
    body:
      name: $ENTITY_NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant accepted the new name for the reading
```
