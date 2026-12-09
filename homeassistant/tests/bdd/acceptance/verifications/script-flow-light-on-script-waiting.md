---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{light}\" is on while the script \"{script}\" is still waiting"
---

# Verification: The caller did not wait for the script

Home Assistant reports the light on and the script still running at the same time.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-light-on-script-waiting
operations:
  - call:
      surface: web
      module: script-flow
      verb: lightOnWhileScriptWaits
    body:
      light: $LIGHT
      script: $SCRIPT
    assert:
      - expr: '.data.both == true'
        check: "the light stayed off or the script is not running: the automation waited for it"
```
