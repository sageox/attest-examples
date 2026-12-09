---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the script \"{script}\""
---

# Business Action: Run a script

Opens the script's own dialog and presses Run, the way a tap on a dashboard
does. What the script did is checked by a later step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-run
operations:
  - call:
      surface: web
      module: scripts
      verb: run
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.ran == true'
        check: the script was started
```
