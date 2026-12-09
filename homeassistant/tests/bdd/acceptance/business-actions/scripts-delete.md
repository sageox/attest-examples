---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the script \"{script}\""
---

# Business Action: Delete a script

Editor menu > Delete, then confirm. Home Assistant returns to the script list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-delete
operations:
  - call:
      surface: web
      module: scripts
      verb: remove
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.removed == true'
        check: Home Assistant deleted the script and went back to the list
```
