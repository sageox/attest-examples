---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the settings of the \"{switch_name}\" from its details"
---

# Business Action: Open a device's settings from its details

Opens the switch's details (Settings > Entities, its row), then the cog in their header.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-open-settings-from-details
operations:
  - call:
      surface: web
      module: more-info
      verb: openSettings
    body:
      name: $SWITCH_NAME
    assert:
      - expr: '.data.opened == true'
        check: its settings opened
```
