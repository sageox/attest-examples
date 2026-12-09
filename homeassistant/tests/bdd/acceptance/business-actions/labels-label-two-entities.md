---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the label \"{label_name}\" to the entities \"{first_entity}\" and \"{second_entity}\""
---

# Business Action: Put a label on two entities

From each entity's own settings: Add label, pick the label, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-label-two-entities
operations:
  - call:
      surface: web
      module: labels
      verb: labelEntities
    body:
      label: $LABEL_NAME
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
    assert:
      - expr: '.data.labeled == true'
        check: both entities carry the label after it was saved
```
