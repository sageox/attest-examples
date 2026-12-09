---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} skips the update"
---

# Business Action: Skip the update

The dialog's Skip button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-skip-the-update
operations:
  - call:
      surface: web
      module: updates
      verb: skip
    assert:
      - expr: '.data.skipped == true'
        check: the update is skipped
```
