---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} asks to recreate the entity IDs on the device page of the \"{entity_name}\""
---

# Business Action: Ask to recreate the entity IDs

The entity's device page > menu > Recreate entity IDs. The proposal stays open for the next steps.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-ask-to-recreate
operations:
  - call:
      surface: web
      module: entities
      verb: askToRecreate
    assert:
      - expr: '.data.asked == true'
        check: Home Assistant shows the proposed entity IDs
```
