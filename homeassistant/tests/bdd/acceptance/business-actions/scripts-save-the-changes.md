---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the changes to the script"
---

# Business Action: Save the changes to a saved script

Presses Save in the script editor and waits until it shows no unsaved
changes, so the next step runs the saved script, not the old one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-save-the-changes
operations:
  - call:
      surface: web
      module: scripts
      verb: saveChanges
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the change before saving
      - expr: '.data.saved == true'
        check: Home Assistant saved the change
```
