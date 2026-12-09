---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the lamp \"{lamp}\" on"
---

# Business Action: lamp on

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-lamp-on
operations:
  - call:
      surface: web
      module: helper-math
      verb: flipLamp
    body:
      lamp: $LAMP
      on: "true"
    assert:
      - expr: '.data.flipped == true'
        check: "the lamp did not turn on"
```
