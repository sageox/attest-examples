---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} finishes creating the helper"
---

# Business Action: Finish creating the helper

Presses Submit, then Finish once Home Assistant created it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-finish
operations:
  - call:
      surface: web
      module: helpers
      verb: finishFlow
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the helper
```
