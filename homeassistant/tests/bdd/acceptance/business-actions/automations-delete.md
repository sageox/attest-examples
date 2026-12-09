---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the automation"
---

# Business Action: Delete the automation

Editor menu > Delete, then confirms.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-delete
operations:
  - call:
      surface: web
      module: automations
      verb: remove
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant deleted it and went back to the list
```
