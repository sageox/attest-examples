---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the copy of the automation to start at {time} and saves it"
---

# Business Action: Make the copy start at a time

Reopens the copy, switches to YAML and gives it a time trigger instead of sunset, then saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-copy-starts-at
operations:
  - call:
      surface: web
      module: automations
      verb: copyStartsAt
    body:
      time: $TIME
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor counted the change
      - expr: '.data.saved == true'
        check: Home Assistant saved the copy
```
