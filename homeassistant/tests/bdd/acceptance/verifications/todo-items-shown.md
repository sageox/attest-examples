---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the items \"{first_item}\" and \"{second_item}\" in the list \"{list}\""
---

# Verification: Both items are on the list

Reads the list on screen, as it is, without reloading it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-items-shown
operations:
  - call:
      surface: web
      module: todo
      verb: itemsShown
    body:
      first: $FIRST_ITEM
      second: $SECOND_ITEM
      list: $LIST
    assert:
      - expr: '.data.bothShown == true'
        check: both items are on the list, spelled as typed
```
