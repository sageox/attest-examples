---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{automation}\" stopped on an error"
---

# Verification: The run stopped on an error

The automation's latest run shows a step in error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-stopped-on-error
operations:
  - call:
      surface: web
      module: script-flow
      verb: stoppedOnError
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.errorShown == true'
        check: "the run shows no error: Home Assistant accepted the action"
```
