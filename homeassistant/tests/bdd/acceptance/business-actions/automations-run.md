---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the automation"
---

# Business Action: Run the automation

Editor menu > Run actions: runs the steps now, the way an owner tries an automation out.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-run
operations:
  - call:
      surface: web
      module: automations
      verb: run
    assert:
      - expr: '.data.started == true'
        check: Run actions was chosen
```
