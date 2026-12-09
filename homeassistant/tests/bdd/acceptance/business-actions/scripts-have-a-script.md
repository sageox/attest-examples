---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" that turns off the \"{light}\""
---

# Business Action: Have a script that turns off a light

Sets up a saved script for the scenario: a new script written in the YAML
editor with one step that turns the light off, saved under the name (tagged
per run). Exports the script's editor address, so a later step by another
person (Casey) can try to open it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-a-script
operations:
  - call:
      surface: web
      module: scripts
      verb: haveScript
    body:
      script: $SCRIPT
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
    exports:
      SCRIPT_PATH: .data.path
```
