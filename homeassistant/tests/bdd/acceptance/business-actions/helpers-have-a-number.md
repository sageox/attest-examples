---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a number helper named \"{helper}\" that goes from {min} to {max}"
---

# Business Action: Have a number helper

Sets up a number helper through Helpers > Create helper > Number, with its minimum and maximum, shown as an input box.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-number
operations:
  - call:
      surface: web
      module: helpers
      verb: haveNumber
    body:
      helper: $HELPER
      min: $MIN
      max: $MAX
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the number
```
