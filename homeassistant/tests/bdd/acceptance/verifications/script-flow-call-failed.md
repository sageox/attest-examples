---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the call to the script \"{script}\" failed"
---

# Verification: The call failed

The caller automation's latest run shows the step in error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-call-failed
operations:
  - call:
      surface: web
      module: script-flow
      verb: callFailed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.failed == true'
        check: "the call went through: Required was enforced when the script ran"
```
