---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} cleans up the automation \"{automation_name}\""
---

# Business Action: Remove the automation this scenario made

Opens the automation this scenario made and deletes it, so it never acts in another scenario on the shared instance.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-clean-up-automation
operations:
  - call:
      surface: web
      module: automations
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the automation opened
  - call:
      surface: web
      module: automations
      verb: remove
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant deleted the automation
```
