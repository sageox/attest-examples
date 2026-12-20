---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pauses it, noting \"{note}\""
---

# Business Action: Pause the open schedule, with a note

Pause, type the note the dialog asks for (it will not confirm without one),
confirm. The note is what the next person on call reads to learn why.

**Fails when:** the dialog does not open, or the Web UI's API refuses the
pause.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: schedules-pause
operations:
  - call:
      surface: web
      module: schedules
      verb: pause
    body:
      note: $NOTE
    assert:
      - expr: '.status == "completed"'
        check: the Pause Schedule dialog opened and took the note
      - expr: '.data.answered == "200"'
        check: the Web UI's API to accept the pause
```
