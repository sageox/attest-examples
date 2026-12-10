---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the note \"{note}\" to the light step"
---

# Business Action: Add a note to the light step

Step menu > Add note on the "Turn on light" step (2026.6), then keeps the note.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-add-note
operations:
  - call:
      surface: web
      module: automations
      verb: addNote
    body:
      step: "Turn on light"
      note: $NOTE
    assert:
      - expr: '.data.noted == true'
        check: the step shows it has a note
```
