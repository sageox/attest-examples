---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the step for the \"{light}\" succeeded"
---

# Verification: The trace shows the light step succeeded

The light step is the script's first; the trace names it with the outcome "executed".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-trace-step-succeeded
operations:
  - call:
      surface: web
      module: scripts
      verb: traceSteps
    assert:
      - expr: '.data.lightStepSucceeded == true'
        check: the light step ran without an error
```
