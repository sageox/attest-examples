---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should not be able to open \"{automation}\" in the automation editor"
---

# Verification: An automation cannot be opened in the editor

Opens the automation from the automation list. With `!secret` anywhere in
automations.yaml, the editor shows "Error loading automation" for every
automation in the file, not just the one with the secret, as the docs say.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-automation-not-openable
operations:
  - call:
      surface: web
      module: config-access
      verb: openYamlAutomation
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.loadError == true'
        check: Home Assistant said it could not load the automation
      - expr: '.data.editor == false'
        check: the automation editor did not open
```
