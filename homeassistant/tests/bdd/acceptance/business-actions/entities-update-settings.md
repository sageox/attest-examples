---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} updates the entity settings"
---

# Business Action: Save the entity settings

Presses Update and waits for Home Assistant to report the new name (it puts the device's name in front).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-update-settings
operations:
  - call:
      surface: web
      module: entities
      verb: updateSettings
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant reports the entity under its new name
```
