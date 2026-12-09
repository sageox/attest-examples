---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches the entities list for \"{text}\""
---

# Business Action: Search the entities list

Settings > Entities, then types in the search field.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-search
operations:
  - call:
      surface: web
      module: entities
      verb: search
    body:
      text: $TEXT
    assert:
      - expr: '.data.searched == true'
        check: the search was typed
```
