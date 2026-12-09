---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a number helper named \"{helper}\" that goes from {min} to {max}"
---

# Business Action: Create a number helper

Helpers > Create helper > Number, with its minimum and maximum, shown as an input box so a value can be typed exactly.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-number
operations:
  - call:
      surface: web
      module: helpers
      verb: createNumber
    body:
      helper: $HELPER
      min: $MIN
      max: $MAX
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the number
```
