---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} resets the entity ID format to the default"
---

# Business Action: Reset the entity ID format

"Reset to default", then Save: the format every entity on the shared instance is named with goes back to how the fixture starts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entity-id-format-reset
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: resetToDefault
    assert:
      - expr: '.data.isDefault == true'
        check: the entity ID format is back to the default
```
