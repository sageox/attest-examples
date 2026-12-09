---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the automation from the automation list"
---

# Business Action: Run an automation from the list

Settings > Automations, the automation's menu > Run actions.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-run-from-the-list
operations:
  - call:
      surface: web
      module: automations
      verb: runFromList
    assert:
      - expr: '.data.chosen == true'
        check: Run actions was chosen
```
