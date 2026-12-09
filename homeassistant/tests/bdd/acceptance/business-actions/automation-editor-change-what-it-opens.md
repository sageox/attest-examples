---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the automation to open the \"{new_device}\" instead of the \"{old_device}\""
---

# Business Action: Change what the automation opens

Reopens the automation, selects the step, removes the old target and adds the new one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-change-what-it-opens
operations:
  - call:
      surface: web
      module: automations
      verb: retarget
    body:
      from: $OLD_DEVICE
      to: $NEW_DEVICE
      kind: "Cover"
    assert:
      - expr: '.data.retargeted == true'
        check: the step now acts on the new device only
```
