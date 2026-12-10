---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the area \"{area_name}\""
---

# Business Action: Open an area

Settings > Areas, then the area's card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-open-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: openArea
    body:
      area: $AREA_NAME
    assert:
      - expr: '.data.opened == true'
        check: the area's page opened
```
