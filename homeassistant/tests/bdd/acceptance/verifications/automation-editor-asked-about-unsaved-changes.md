---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be asked whether to keep or discard the unsaved changes to the automation"
---

# Verification: Asked about the unsaved changes

Home Assistant asks "Save changes?", offering Save and Don't save, and stays on the automation until answered.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-asked-about-unsaved-changes
operations:
  - call:
      surface: web
      module: automations
      verb: askedToSave
    assert:
      - expr: '.data.asked == true'
        check: Home Assistant asked before leaving the unsaved changes
      - expr: '.data.canDiscard == true'
        check: Don't save is offered
      - expr: '.data.canSave == true'
        check: Save is offered
      - expr: '.data.stayed == true'
        check: the automation stayed open while asking
```
