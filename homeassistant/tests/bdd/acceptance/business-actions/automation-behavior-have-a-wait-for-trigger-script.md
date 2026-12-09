---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" that turns on the \"{first}\", waits for a trigger of \"{motion}\" turning off, then turns on the \"{second}\""
---

# Business Action: Have a script that waits for a trigger

Pasted as YAML into a new script and saved: turn on, **Wait for a trigger** (State, to off), turn on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-wait-for-trigger-script
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveScript
    body:
      script: $SCRIPT
      shape: "wait-trigger"
      first: $FIRST
      motion: $MOTION
      second: $SECOND
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
