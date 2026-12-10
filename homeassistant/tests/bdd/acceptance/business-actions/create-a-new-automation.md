---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a new automation"
---

# Business Action: Create a new automation

Settings > Automations > "Create automation" > "Create new automation",
ending in the empty editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: create-a-new-automation
operations:
  - call:
      surface: web
      module: automations
      verb: createNew
    assert:
      - expr: '.data.editing == true'
        check: the empty automation editor opened
```
