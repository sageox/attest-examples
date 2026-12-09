---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} fixes the repair for the automation \"{automation_name}\""
---

# Business Action: Fix the automation's repair

Opens the repair and confirms it (Home Assistant's fix flow for an unknown action is a confirmation).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-fix-the-automation-repair
operations:
  - call:
      surface: web
      module: repairs
      verb: fixRepair
    body:
      kind: "automation"
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.fixed == true'
        check: Home Assistant finished the repair
```
