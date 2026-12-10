---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has labeled the entity \"{entity_name}\" with the label \"{label_name}\""
---

# Business Action: An entity with a new label

Creates the label (per-run tag), then adds it from the entity's own settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: labels-has-a-labeled-entity
operations:
  - call:
      surface: web
      module: labels
      verb: hasLabeledEntity
    body:
      label: $LABEL_NAME
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.labeled == true'
        check: the entity carries the new label
```
