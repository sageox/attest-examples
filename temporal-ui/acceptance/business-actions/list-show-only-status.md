---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows only the {status} workflows"
---

# Business Action: Show only the workflows in one status

Clicks the count for that status above the table ("1 Failed"), which
narrows the list to it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: list-show-only-status
operations:
  - call:
      surface: web
      module: list
      verb: showOnly
    body:
      status: $STATUS
    assert:
      - expr: '.data.narrowed == true'
        check: the list narrowed to that status
```
