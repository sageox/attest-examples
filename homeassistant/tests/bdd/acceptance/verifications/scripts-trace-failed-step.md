---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see which step failed and the reason"
---

# Verification: The trace shows which step failed and why

Selects the step the trace marks with an error and reads the "Error: ..." line Home Assistant shows beside it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-trace-failed-step
operations:
  - call:
      surface: web
      module: scripts
      verb: failedStep
    assert:
      - expr: '.data.failedStep != ""'
        check: the trace marks one step as failed
      - expr: '.data.reason != ""'
        check: Home Assistant says why it failed
```
