---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a new script"
---

# Business Action: Create a new script

Settings > Scripts > Create script > Create new script.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-create-new-script
operations:
  - call:
      surface: web
      module: automations
      verb: createNewScript
    assert:
      - expr: '.data.editing == true'
        check: the empty script editor opened
```
