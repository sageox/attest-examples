---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to open the automation \"{automation_name}\""
---

# Business Action: Try to open an automation

Opens the automation's editor at its own address, the way a shared link or a
bookmark would, then waits for Home Assistant to either draw the editor or
refuse. The automation is the one an earlier step created in this scenario
(its id arrives as AUTOMATION_ID). A refusal is judged by a later step, e.g.
"Casey should be kept out of Automations and returned to their dashboard".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-try-to-open-an-automation
operations:
  - call:
      surface: web
      module: automations
      verb: tryOpenAutomation
    body:
      id: $AUTOMATION_ID
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing the automation or by refusing it
```
