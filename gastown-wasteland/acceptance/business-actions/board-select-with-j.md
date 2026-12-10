---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} selects \"{title}\" on the board with the J key"
---

# Business Action: Select a job with J

Presses J until that job's row is the selected one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: board-select-with-j
operations:
  - call:
      surface: web
      module: board
      verb: selectWithJ
    body:
      title: $TITLE
    assert:
      - expr: '.data.selected == $TITLE'
        check: that job is the selected row
```
