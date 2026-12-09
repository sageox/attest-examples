---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the filters and filters the automation list by the room \"{room}\""
---

# Business Action: Clear the filters and filter by a room

Opens the list afresh (no filters), then Filters > Areas and the room created in this scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-filter-by-room
operations:
  - call:
      surface: web
      module: automations
      verb: filterBy
    body:
      kind: "area"
      clearFirst: "yes"
    assert:
      - expr: '.data.filtered == true'
        check: the room filter was chosen
```
