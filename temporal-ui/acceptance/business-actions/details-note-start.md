---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} notes when \"{id}\" started"
---

# Business Action: Note when a workflow started

On the workflow's page, reads "Start" in the header's details, in the zone
shown, and keeps it for a later step to compare with.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: details-note-start
operations:
  - call:
      surface: web
      module: details
      verb: noteStart
    body:
      id: $ID
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.readable == true'
        check: the start to read as a date and time
```
