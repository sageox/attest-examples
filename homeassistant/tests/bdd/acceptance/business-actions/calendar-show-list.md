---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the Calendar to the 7-day list"
---

# Business Action: Show the next 7 days as a list

Presses Calendar's "List (7 days)" view.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-show-list
operations:
  - call:
      surface: web
      module: calendar
      verb: showList
    assert:
      - expr: '.data.shown == true'
        check: the 7-day list is showing
```
