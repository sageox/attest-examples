---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes it start the vacuums on the \"{floor}\" except those in the \"{room}\""
---

# Business Action: Aim an action at a floor, leaving a room out

Adds "Start vacuum cleaner", picks the floor as its target (Add target), then leaves the room out (Exclude target).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-start-vacuums-on-floor-except
operations:
  - call:
      surface: web
      module: automations
      verb: aimAtFloorExcept
    body:
      search: 'vacuum start'
      choice: 'Start vacuum cleaner'
      floor: $FLOOR
      room: $ROOM
    assert:
      - expr: '.data.aimed == true'
        check: the step shows something excluded
```
