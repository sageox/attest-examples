---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on every light"
---

# Business Action: turn on every light

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-turn-on-every-light
operations:
  - call:
      surface: web
      module: helper-math
      verb: turnLightsOn
    body:
      lights: "every light"
    assert:
      - expr: '.data.on == true'
        check: "the lights did not turn on"
```
