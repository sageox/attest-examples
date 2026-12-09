---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the script \"{script}\" when solar power runs low"
---

# Business Action: Run a script

Performs the script's action from Settings > Tools > Actions.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-run-script-from-actions
operations:
  - call:
      surface: web
      module: organizing
      verb: runScript
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.ran == true'
        check: "Home Assistant refused to run the script"
```
