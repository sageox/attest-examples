---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should warn that automations and dashboards keep the old entity IDs"
---

# Verification: The warning before entity IDs change

Reads the open Recreate entity IDs dialog: it says no configuration (automations, scripts, scenes, dashboards) is changed, and lists what will be renamed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-recreate-warning
operations:
  - call:
      surface: web
      module: entities
      verb: recreateWarning
    assert:
      - expr: '.data.warned == true'
        check: Home Assistant warns that automations and dashboards keep the old IDs
      - expr: '.data.proposed == true'
        check: the dialog lists the IDs it will change
```
