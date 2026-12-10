---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes the label \"{label}\" off the \"{entity}\""
---

# Business Action: Take a label off an entity

Opens the entity's settings, removes the label chip and updates.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-take-label-off
operations:
  - call:
      surface: web
      module: organizing
      verb: takeLabelOff
    body:
      label: $LABEL
      entity: $ENTITY
    assert:
      - expr: '.data.removed == true'
        check: "the label chip was not removed"
```
