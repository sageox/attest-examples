---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the entities \"{first_entity}\" and \"{second_entity}\" and the automation \"{automation_name}\" in the entities list"
---

# Verification: Only the labeled items in the entities list

Reads the filtered entities list: exactly the two entities and the automation (an automation is an entity, so its label lists it here too).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-only-entities
operations:
  - call:
      surface: web
      module: labels
      verb: onlyEntities
    body:
      first: $FIRST_ENTITY
      second: $SECOND_ENTITY
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.only == true'
        check: the label filter leaves exactly the labeled entities and automation
```
