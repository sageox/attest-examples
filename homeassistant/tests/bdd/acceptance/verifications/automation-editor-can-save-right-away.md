---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to save the automation right away, without first changing a value"
---

# Verification: The automation can be saved right away

The Save button shows unsaved changes, so pressing it keeps them. home-assistant/frontend#53172 and home-assistant/frontend#54932 left it idle after this kind of change.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-can-save-right-away
operations:
  - call:
      surface: web
      module: automations
      verb: canSaveNow
    assert:
      - expr: '.data.changesToSave == true'
        check: the editor counts the change as unsaved; otherwise Save would not keep it
```
