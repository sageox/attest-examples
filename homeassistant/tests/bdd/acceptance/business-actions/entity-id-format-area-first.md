---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has chosen to put the area name before the device name in new entity IDs"
---

# Business Action: Area first in entity IDs

Settings > System > Entity ID format: the default (Area, Parent device, Device, Entity), reset to it if an earlier run left another.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: entity-id-format-area-first
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: ensureAreaFirst
    assert:
      - expr: '.data.areaFirst == true'
        check: the format starts with the area
```
