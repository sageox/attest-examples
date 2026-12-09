---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the field for adding items empty again"
---

# Verification: The add field is ready for the next item

Reads the list's add field right after the last item went in: it should be empty, ready for the next one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-add-field-empty
operations:
  - call:
      surface: web
      module: todo
      verb: addFieldEmpty
    assert:
      - expr: '.data.fieldEmpty == true'
        check: the add field emptied after the item was added
```
