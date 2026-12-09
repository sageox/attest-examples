---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses to leave the area name out of new entity IDs"
---

# Business Action: Leave the area out of new entity IDs

Settings > System > Entity ID format: the "Area" chip removed, then Save. Passes once a fresh load shows the format without it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entity-id-format-leave-area-out
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: leaveAreaOut
    assert:
      - expr: '.data.areaLeftOut == true'
        check: the stored format no longer includes the area
```
