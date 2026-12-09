---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} recreates the device's entity IDs from its new name"
---

# Business Action: Recreate the entity IDs

Device page menu > Recreate entity IDs, then Update on the list of changes Home Assistant proposes.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-recreate-entity-ids
operations:
  - call:
      surface: web
      module: devices
      verb: recreateEntityIds
    assert:
      - expr: '.data.warned == true'
        check: Home Assistant warned that automations and dashboards keep the old IDs
      - expr: '.data.changed == true'
        check: the entity ID now follows the new name
```
