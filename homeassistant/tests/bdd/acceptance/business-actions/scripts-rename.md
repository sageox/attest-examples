---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the script \"{script}\" to \"{name}\""
---

# Business Action: Rename a script

Editor menu > Rename, the new name, then Save. The script keeps its id, so
whatever calls it keeps working. The run's tag stays on the new name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-rename
operations:
  - call:
      surface: web
      module: scripts
      verb: rename
    body:
      script: $SCRIPT
      name: $NAME
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the new name
      - expr: '.data.saved == true'
        check: Home Assistant saved the new name
```
