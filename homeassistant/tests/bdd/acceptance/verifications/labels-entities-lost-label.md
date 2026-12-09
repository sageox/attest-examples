---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the label \"{label_name}\" on the entities \"{first_entity}\" and \"{second_entity}\""
---

# Verification: The label is off both entities

Each entity's settings, opened afresh, no longer list the deleted label.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-entities-lost-label
operations:
  - call:
      surface: web
      module: labels
      verb: entitiesCarryLabel
    body:
      label: $LABEL_NAME
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
      expect: absent
    assert:
      - expr: '.data.matches == true'
        check: deleting the label took it off the entities too
```
