---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see \"{first_item}\" or \"{second_item}\" in the list \"{list}\""
---

# Verification: The cleared items are gone

Opens the list afresh, waits for it to load, and checks neither item is on it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-items-gone
operations:
  - call:
      surface: web
      module: todo
      verb: itemsAbsent
    body:
      first: $FIRST_ITEM
      second: $SECOND_ITEM
      list: $LIST
    assert:
      - expr: '.data.listLoaded == true'
        check: the list loaded
      - expr: '.data.neitherShown == true'
        check: neither cleared item is on the list
```
