---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a group helper named \"{helper}\" that adds up the \"{first}\" and \"{second}\" sensors"
---

# Business Action: Have a group helper that adds sensors up

Helpers > Create helper > Group > Sensor group: names it (with this run's tag), picks the two sensors as members, chooses Sum, and finishes the flow.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-sum-group
operations:
  - call:
      surface: web
      module: helpers
      verb: haveSumGroup
    body:
      helper: $HELPER
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the group
```
