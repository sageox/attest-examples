---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds \"{item}\" to the \"{list}\""
---

# Business Action: Add an item to a to-do list

Opens the list under To-do lists, types the item and presses the add button.
The driver appends a short random tag to the item so an item left by an
earlier run can never satisfy later checks. The field clearing after an add
is part of the outcome: a field that keeps the old text was reported for the
add button in home-assistant/frontend#54256.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-add-to-a-list
operations:
  - call:
      surface: web
      module: dashboards
      verb: addToList
    body:
      item: $ITEM
      list: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the new item appears on the list
      - expr: '.data.inputCleared == true'
        check: the field cleared so the next item can be typed straight away
```
