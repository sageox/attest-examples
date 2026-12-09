---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the settings"
---

# Business Action: Save the settings

Presses Update and waits for the settings to close.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-save-settings
operations:
  - call:
      surface: web
      module: more-info
      verb: saveSettings
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the settings
```
