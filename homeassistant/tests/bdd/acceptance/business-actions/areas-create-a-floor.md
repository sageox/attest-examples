---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a floor named \"{floor_name}\""
---

# Business Action: Create a floor

Settings > Areas, labels & zones > Add > Create floor, named with a per-run tag.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-create-a-floor
operations:
  - call:
      surface: web
      module: areas
      verb: createFloor
    body:
      name: $FLOOR_NAME
    assert:
      - expr: '.data.created == true'
        check: the floor shows up in Areas
```
