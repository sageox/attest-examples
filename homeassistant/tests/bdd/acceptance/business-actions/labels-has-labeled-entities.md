---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has labeled the entities \"{first_entity}\" and \"{second_entity}\" with the label \"{label_name}\""
---

# Business Action: Two entities with a new label

Creates the label (with a per-run tag) and puts it on both entities from their settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: labels-has-labeled-entities
operations:
  - call:
      surface: web
      module: labels
      verb: hasLabeledEntities
    body:
      label: $LABEL_NAME
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
    assert:
      - expr: '.data.labeled == true'
        check: both entities carry the new label
```
