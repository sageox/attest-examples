---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} cancels the removal in the Marketplace"
---

# Business Action: Cancel the removal

Cancel in Home Assistant's still-in-use warning.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: marketplace-cancel-removal
operations:
  - call:
      surface: web
      module: marketplace
      verb: cancelRemoval
    assert:
      - expr: '.data.cancelled == true'
        check: the warning closed without removing anything
```
