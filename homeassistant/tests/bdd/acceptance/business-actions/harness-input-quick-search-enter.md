---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the highlighted quick search result with Enter"
---

# Business Action: Open the highlighted result with Enter

Presses Enter in the search box: quick search picks the highlighted row.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-quick-search-enter
operations:
  - call:
      surface: web
      module: harness-input
      verb: quickSearchEnter
    assert:
      - expr: '.data.pressed == true'
        check: the key reached the page
```
