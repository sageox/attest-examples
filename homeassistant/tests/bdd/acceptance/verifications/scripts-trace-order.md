---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see each step of the script \"{script}\" in the order it ran"
---

# Verification: The trace shows each step in the order it ran

Reads the steps the trace draws, in order, by the names HA gives them: "Turn off light, executed", then the thermostat step.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-trace-order
operations:
  - call:
      surface: web
      module: scripts
      verb: traceSteps
    assert:
      - expr: '.data.count == 2'
        check: the trace shows both steps
      - expr: '.data.lightStepFirst == true'
        check: the light step comes first
      - expr: '.data.thenThermostat == true'
        check: the thermostat step comes second
```
