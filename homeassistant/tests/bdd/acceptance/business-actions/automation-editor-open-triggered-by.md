---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the \"Triggered by\" condition of the automation"
---

# Business Action: Open the Triggered by condition

Selects the condition inside the If step; its settings open in the sidebar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-open-triggered-by
operations:
  - call:
      surface: web
      module: automations
      verb: openTriggeredBy
    assert:
      - expr: '.data.opened == true'
        check: the Triggered by settings opened
```
