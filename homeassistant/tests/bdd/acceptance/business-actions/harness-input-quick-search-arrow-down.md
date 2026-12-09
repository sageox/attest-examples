---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves down one result in quick search with the arrow key"
---

# Business Action: Move down one quick search result

Presses the down arrow key once, in the search box the person just typed in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-quick-search-arrow-down
operations:
  - call:
      surface: web
      module: harness-input
      verb: quickSearchArrowDown
    assert:
      - expr: '.data.pressed == true'
        check: the key reached the page
```
