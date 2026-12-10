---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" that waits for a template saying \"{motion}\" is off, then turns on the \"{light}\""
---

# Business Action: Have a script that waits for a template

**Wait for a template** (`is_state(..., 'off')`), then turn on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-wait-template-script
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveScript
    body:
      script: $SCRIPT
      shape: "wait-template"
      motion: $MOTION
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
