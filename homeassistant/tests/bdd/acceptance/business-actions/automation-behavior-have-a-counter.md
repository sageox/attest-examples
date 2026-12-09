---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a counter helper named \"{helper}\""
---

# Business Action: Have a counter

Settings > Helpers > Create helper > Counter, with a per-run name. It starts at 0 and counts by 1.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-counter
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveCounter
    body:
      helper: $HELPER
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the counter
```
