---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} calls the script \"{script}\" from an automation in YAML with the level {level}"
---

# Business Action: Call a script with a value

Saves a small automation whose only action is the script's own action with the level as data, and runs it from its editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-call-with-level
operations:
  - call:
      surface: web
      module: script-flow
      verb: callScript
    body:
      script: $SCRIPT
      level: $LEVEL
    assert:
      - expr: '.data.started == true'
        check: "the automation that calls the script was not run"
```
