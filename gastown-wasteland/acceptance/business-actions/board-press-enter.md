---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} presses Enter"
---

# Business Action: Press Enter

One Enter key press on the page.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-press-enter
operations:
  - call:
      surface: web
      module: board
      verb: pressEnter
    assert:
      - expr: '.data.pressed == true'
        check: the browser took the key press
```
