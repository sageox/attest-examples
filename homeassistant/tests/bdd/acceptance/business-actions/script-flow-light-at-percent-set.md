---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the \"{light}\" on at {percent} percent"
---

# Business Action: Put a light at a brightness

Turns the light on at the brightness through Settings > Tools > Actions and reads it back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-light-at-percent-set
operations:
  - call:
      surface: web
      module: script-flow
      verb: lightAt
    body:
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.matches == true'
        check: "the light did not reach the brightness, so the scenario would not start from the state it describes"
```
