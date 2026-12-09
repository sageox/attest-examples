---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{automation}\" finished without an error although the script \"{script}\" failed"
---

# Verification: The script's failure did not reach the caller

The script's own run shows the failed step; the automation's run has two executed steps and none in error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-caller-finished-despite-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: finishedDespiteScript
    body:
      automation: $AUTOMATION
      script: $SCRIPT
    assert:
      - expr: '.data.scriptFailed == true'
        check: "the script did not fail, so nothing was proven"
      - expr: '.data.automationClean == true'
        check: "the automation's run shows an error or did not reach its last step"
```
