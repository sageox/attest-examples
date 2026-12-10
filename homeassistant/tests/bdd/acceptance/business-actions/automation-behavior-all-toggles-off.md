---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off every toggle helper this scenario made"
---

# Business Action: Switch off every toggle the scenario made

One **Input boolean: Turn off** from Tools > Actions, aimed at every toggle this scenario created.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-all-toggles-off
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: allTogglesOff
    assert:
      - expr: '.data.allOff == true'
        check: every toggle the scenario made is off
```
