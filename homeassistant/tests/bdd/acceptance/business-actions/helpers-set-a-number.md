---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the helper \"{helper}\" to {value}"
---

# Business Action: Set a number helper

Opens the number's own dialog, types the value in its box and moves on, which is when Home Assistant takes it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-set-a-number
operations:
  - call:
      surface: web
      module: helpers
      verb: setNumber
    body:
      helper: $HELPER
      value: $VALUE
    assert:
      - expr: '.data.set == true'
        check: the value was entered
```
