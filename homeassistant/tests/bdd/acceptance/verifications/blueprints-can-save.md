---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to save the automation made from the blueprint"
---

# Verification: The automation made from the blueprint saves

Presses Save, confirms the suggested name if asked, and waits for the automation to open under its own address.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-can-save
operations:
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
