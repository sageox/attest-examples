---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" stayed off because the automation \"{automation}\" stopped on the error in the script \"{script}\""
---

# Verification: The caller stopped on the script's error

After the script ended, the automation's latest run shows an error step and the light its next step would have turned on is still off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-caller-stopped-on-error
operations:
  - call:
      surface: web
      module: script-flow
      verb: stoppedOnScriptError
    body:
      light: $LIGHT
      automation: $AUTOMATION
      script: $SCRIPT
    assert:
      - expr: '.data.scriptEnded == true'
        check: "the script never ended"
      - expr: '.data.errorShown == true'
        check: "the automation's run does not show the script's error"
      - expr: '.data.lightOff == true'
        check: "the light came on: the automation did not wait for the script, so its error did not stop it"
```
