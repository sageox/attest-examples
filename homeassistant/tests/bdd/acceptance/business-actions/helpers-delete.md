---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the helper \"{helper}\""
---

# Business Action: Delete a helper

Opens the helper's settings, presses Delete and confirms. Passes once Home Assistant no longer reports it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-delete
operations:
  - call:
      surface: web
      module: helpers
      verb: remove
    body:
      helper: $HELPER
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant deleted the helper
```
