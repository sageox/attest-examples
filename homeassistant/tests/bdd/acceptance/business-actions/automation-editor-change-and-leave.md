---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the automation again and tries to leave without saving"
---

# Business Action: Change the automation and try to leave without saving

Switches off the first step (an unsaved change), then presses the editor's back arrow.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-change-and-leave
operations:
  - call:
      surface: web
      module: automations
      verb: changeAndLeave
    assert:
      - expr: '.data.changed == true'
        check: the editor counted the change as unsaved
```
