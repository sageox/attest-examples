---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes back from the script's trace"
---

# Business Action: Go back from the script's trace

Presses the back arrow on the script's trace.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-trace-back-from-the-script
operations:
  - call:
      surface: web
      module: automations
      verb: backFromScriptTrace
    assert:
      - expr: '.data.pressed == true'
        check: the back arrow was pressed
```
