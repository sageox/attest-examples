---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the note \"{note}\" on the light step after reopening the automation"
    - "{persona} should see the note \"{note}\" on the copy's light step too"
---

# Verification: The step's note was kept

Reopens the automation (the copy, after a duplicate) and reads the note on its light step: the note icon is shown and its tooltip has the exact text.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-note-kept
operations:
  - call:
      surface: web
      module: automations
      verb: noteOn
    body:
      step: "Turn on light"
      note: $NOTE
    assert:
      - expr: '.data.hasNote == true'
        check: the light step shows it has a note
      - expr: '.data.sameNote == true'
        check: the note says exactly what was written
```
