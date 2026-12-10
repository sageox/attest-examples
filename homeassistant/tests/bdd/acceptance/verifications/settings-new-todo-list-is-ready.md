---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the new list among the integration's entries and in To-do lists"
---

# Verification: The new to-do list is ready to use

After a fresh page load the new entry is listed on the Local to-do integration page, and the list itself appears in the To-do lists panel, ready for items.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-new-todo-list-is-ready
operations:
  - call:
      surface: web
      module: settings
      verb: todoListAvailable
    assert:
      - expr: '.data.entryListed == true'
        check: the integration page lists the entry the owner just added
      - expr: '.data.listInTodo == true'
        check: the new list shows up in To-do lists, where the owner will use it
```
