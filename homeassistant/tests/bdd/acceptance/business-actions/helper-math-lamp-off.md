---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the lamp \"{lamp}\" off"
---

# Business Action: lamp off

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-lamp-off
operations:
  - call:
      surface: web
      module: helper-math
      verb: flipLamp
    body:
      lamp: $LAMP
      on: "false"
    assert:
      - expr: '.data.flipped == true'
        check: "the lamp did not turn off"
```
