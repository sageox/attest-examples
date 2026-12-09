---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{marker}\" when the \"{light}\" changes from off to on"
---

# Business Action: Have an automation started by a change from off to on

A **State changed** trigger with **From** off and **To** on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-from-off-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "from-off"
      marker: $MARKER
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
