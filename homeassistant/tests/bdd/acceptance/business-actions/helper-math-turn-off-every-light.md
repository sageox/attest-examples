---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns every light off"
---

# Business Action: turn off every light

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-turn-off-every-light
operations:
  - call:
      surface: web
      module: helper-math
      verb: turnLightsOff
    assert:
      - expr: '.data.off == true'
        check: "the lights did not turn off"
```
