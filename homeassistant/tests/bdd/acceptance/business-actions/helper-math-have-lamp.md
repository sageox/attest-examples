---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the lamp \"{lamp}\" switched on"
---

# Business Action: have lamp

An on/off switch standing in for a lamp.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-have-lamp
operations:
  - call:
      surface: web
      module: helper-math
      verb: haveLamp
    body:
      lamp: $LAMP
    assert:
      - expr: '.data.created == true'
        check: "the lamp was not on"
```
