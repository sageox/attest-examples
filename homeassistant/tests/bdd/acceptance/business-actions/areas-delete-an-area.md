---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the area \"{area_name}\""
---

# Business Action: Delete an area

The area page's menu > Delete, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-delete-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: deleteArea
    body:
      area: $AREA_NAME
    assert:
      - expr: '.data.confirmed == true'
        check: the person confirmed the deletion
```
