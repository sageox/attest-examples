---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the profile search"
---

# Business Action: Clear the profile search

Empties the field, then waits 1.2 s, well past the page's 300 ms debounce,
so the page has acted on the empty field.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profiles-clear
operations:
  - call:
      surface: web
      module: profiles
      verb: clear
    assert:
      - expr: '.data.cleared == true'
        check: the field was emptied
```
