---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the automation"
---

# Business Action: Open the automation

Opens the automation saved earlier in this scenario, fresh from Home Assistant.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-open-the-automation
operations:
  - call:
      surface: web
      module: automations
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the automation opened in the editor
```
