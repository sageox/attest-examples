---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} calls the script \"{script}\" from an automation in YAML without giving a level"
---

# Business Action: Call a script with no value

Saves a small automation whose only action is the script's own action with no data, and runs it from its editor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-call-without-level
operations:
  - call:
      surface: web
      module: script-flow
      verb: callScript
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.started == true'
        check: "the automation that calls the script was not run"
```
