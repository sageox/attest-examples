---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the to-do list \"{list}\" in the list of to-do lists"
---

# Verification: The list is among the to-do lists

Opens To-do lists afresh and looks for the list by name in the list of lists.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-list-is-listed
operations:
  - call:
      surface: web
      module: todo
      verb: listListed
    body:
      name: $LIST
    assert:
      - expr: '.data.listed == true'
        check: the new list is among the to-do lists
```
