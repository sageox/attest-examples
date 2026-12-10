---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that starts as \"{first_id}\" when \"{first}\" turns on or as \"{second_id}\" when \"{second}\" turns on, and turns on the \"{first_mark}\" or the \"{second_mark}\" for whichever started it"
---

# Business Action: Have an automation that branches on its trigger IDs

Two State triggers, each with a trigger ID, and a Choose with a **Triggered by** condition per ID.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-trigger-id-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "trigger-ids"
      first: $FIRST
      firstId: $FIRST_ID
      second: $SECOND
      secondId: $SECOND_ID
      firstMark: $FIRST_MARK
      secondMark: $SECOND_MARK
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
