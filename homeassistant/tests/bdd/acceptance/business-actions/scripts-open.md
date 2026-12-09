---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the script \"{script}\""
---

# Business Action: Open a script

Opens the saved script in its editor, fresh from Home Assistant.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-open
operations:
  - call:
      surface: web
      module: scripts
      verb: open
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.opened == true'
        check: the script editor opened
```
