---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the note \"{note}\" and a due date of tomorrow to the item \"{item}\""
---

# Business Action: Add a note and a due date to an item

Opens the item's editor, types the note, picks tomorrow in the due date picker, and saves the item.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: todo-note-and-due-tomorrow
operations:
  - call:
      surface: web
      module: todo
      verb: noteAndDueTomorrow
    body:
      item: $ITEM
      note: $NOTE
    assert:
      - expr: '.data.saved == true'
        check: the item editor saved and closed
```
