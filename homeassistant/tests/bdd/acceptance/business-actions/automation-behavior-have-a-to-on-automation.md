---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{marker}\" when the \"{light}\" changes to on"
---

# Business Action: Have an automation started by a change to on

A **State changed** trigger with only **To** on: it reacts from any state, including unavailable.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-to-on-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "to-on"
      marker: $MARKER
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
