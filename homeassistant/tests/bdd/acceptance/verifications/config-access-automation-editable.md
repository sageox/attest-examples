---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be able to open \"{automation}\" in the automation editor"
---

# Verification: An automation opens in the editor

Opens the automation from the automation list: the editor shows it, with
no notice that it cannot be edited.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-automation-editable
operations:
  - call:
      surface: web
      module: config-access
      verb: openYamlAutomation
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.editor == true'
        check: the automation opened in the editor, editable
      - expr: '.data.loadedCleanly == true'
        check: Home Assistant showed no error loading it
```
