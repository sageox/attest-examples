---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the helper \"{helper}\" to \"{name}\""
---

# Business Action: Rename a helper

Opens the helper's settings, changes its name (keeping this run's tag) and presses Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-rename
operations:
  - call:
      surface: web
      module: helpers
      verb: rename
    body:
      helper: $HELPER
      name: $NAME
    assert:
      - expr: '.data.updated == true'
        check: Home Assistant saved the new name
```
