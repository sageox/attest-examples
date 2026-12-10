---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a toggle helper named \"{helper}\""
---

# Business Action: Have a toggle helper

Sets up a toggle helper through Helpers > Create helper > Toggle, named with this run's tag. It starts off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-toggle
operations:
  - call:
      surface: web
      module: helpers
      verb: haveToggle
    body:
      helper: $HELPER
      on: no
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the toggle
```
