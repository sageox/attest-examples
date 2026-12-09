---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the label \"{label_name}\" on the entities \"{first_entity}\" and \"{second_entity}\""
---

# Verification: Both entities carry the label

Each entity's settings, opened afresh, list the label.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-entities-carry-label
operations:
  - call:
      surface: web
      module: labels
      verb: entitiesCarryLabel
    body:
      label: $LABEL_NAME
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
      expect: present
    assert:
      - expr: '.data.matches == true'
        check: both entities show the label under its current name
```
