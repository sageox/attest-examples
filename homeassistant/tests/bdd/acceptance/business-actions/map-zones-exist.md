---
doc-audience: human
status: validated
aliases:
  fast:
    - "the zones \"{first}\", \"{second}\" and \"{third}\" exist"
---

# Business Action: Three zones exist

Home always exists; any other zone is made in Settings > Zones with a per-run tag (HA places it near home).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: map-zones-exist
operations:
  - call:
      surface: web
      module: map
      verb: ensureZone
    body:
      name: $FIRST
    assert:
      - expr: '.data.exists == true'
        check: the first zone exists
  - call:
      surface: web
      module: map
      verb: ensureZone
    body:
      name: $SECOND
    assert:
      - expr: '.data.exists == true'
        check: the second zone exists
  - call:
      surface: web
      module: map
      verb: ensureZone
    body:
      name: $THIRD
    assert:
      - expr: '.data.exists == true'
        check: the third zone exists
```
