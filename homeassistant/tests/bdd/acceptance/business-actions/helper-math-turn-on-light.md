---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the light \"{light}\""
---

# Business Action: turn on light

A direct action on the entity.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-turn-on-light
operations:
  - call:
      surface: web
      module: helper-math
      verb: turnLightsOn
    body:
      lights: $LIGHT
    assert:
      - expr: '.data.on == true'
        check: "the light did not turn on"
```
