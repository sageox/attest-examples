---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts the automation \"{automation}\" from its editor"
---

# Business Action: Run an automation from its editor

Opens the automation and chooses Run actions from the editor menu.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-run-automation-from-editor
operations:
  - call:
      surface: web
      module: script-flow
      verb: runAutomation
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.started == true'
        check: "Run actions was not chosen"
```
