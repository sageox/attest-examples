---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" that turns off the \"{light}\" and then asks the thermostat for a temperature it cannot reach"
---

# Business Action: Have a script whose second step fails

Sets up a saved script written in YAML: turn off the light, then set the demo thermostat to 1000 degrees. No thermostat accepts that, so Home Assistant rejects the second step when it runs: a failure the trace records against that step.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-a-script-that-fails
operations:
  - call:
      surface: web
      module: scripts
      verb: haveScript
    body:
      script: $SCRIPT
      light: $LIGHT
      kind: then-fails
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
