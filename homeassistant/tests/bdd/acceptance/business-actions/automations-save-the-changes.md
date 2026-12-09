---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the changes"
---

# Business Action: Save the changes

Presses Save on an automation with unsaved changes and waits until it shows none. A Save button that never registered the change is the cross-step failure class this catches.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-save-the-changes
operations:
  - call:
      surface: web
      module: automations
      verb: save
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the change as unsaved; if not, Save would not keep it
      - expr: '.data.saved == true'
        check: Home Assistant saved the change
```
