---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks up \"{query}\" in the profile search"
---

# Business Action: Look up a profile

Types the query into Profile Search.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profiles-look-up
operations:
  - call:
      surface: web
      module: profiles
      verb: lookUp
    body:
      query: $QUERY
      held: false
    assert:
      - expr: '.data.query == $QUERY'
        check: the field took the query
```
