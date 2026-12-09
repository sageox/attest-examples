---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see in the automation's trace that it stopped at its condition, which checked the \"{gate}\""
---

# Verification: The trace shows the run stopped at its condition

The template condition is drawn as failed, the step after it as not executed, and the condition's details name the lock it checked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-trace-stopped-at-condition
operations:
  - call:
      surface: web
      module: automations
      verb: stoppedAtCondition
    body:
      gate: $GATE
    assert:
      - expr: '.data.conditionFailed == true'
        check: the trace shows the condition failed
      - expr: '.data.stepSkipped == true'
        check: the trace shows the step after it never ran
      - expr: '.data.namesTheGate == true'
        check: the condition details name the device it checked
```
