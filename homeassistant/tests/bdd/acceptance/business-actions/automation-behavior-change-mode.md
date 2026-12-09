---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the mode of the automation \"{automation}\" to \"{mode}\""
---

# Business Action: Change an automation's mode

The editor's Menu > **Change mode**, the mode, **Change mode**, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-change-mode
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: changeMode
    body:
      automation: $AUTOMATION
      mode: $MODE
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
      - expr: '.data.changed == true'
        check: Home Assistant now runs the automation in that mode
```
