---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the item \"{item}\" with the note \"{note}\" and due tomorrow"
---

# Verification: The item shows its note and due date

The item's row on the list shows the note and says it is due tomorrow.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: todo-item-note-and-due
operations:
  - call:
      surface: web
      module: todo
      verb: itemNoteAndDue
    body:
      item: $ITEM
      note: $NOTE
    assert:
      - expr: '.data.noted == true'
        check: the row shows the note
      - expr: '.data.dueTomorrow == true'
        check: the row says the item is due tomorrow
```
