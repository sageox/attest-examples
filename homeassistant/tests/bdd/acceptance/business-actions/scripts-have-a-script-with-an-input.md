---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" with an input, a variable and two steps"
---

# Business Action: Have a script with an input, a variable and two steps

Sets up a saved script written in YAML: an input (a "Room" field), a "Define variables" step, and two steps that turn lights off. The variable is a step so the visual editor shows it. Notes what the visual editor shows right after saving, for a later before-and-after comparison.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-a-script-with-an-input
operations:
  - call:
      surface: web
      module: scripts
      verb: haveScript
    body:
      script: $SCRIPT
      kind: input-variable-two-steps
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
