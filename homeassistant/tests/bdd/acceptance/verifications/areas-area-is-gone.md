---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the area \"{area_name}\" in the areas list"
---

# Verification: The area is gone

A fresh load of Areas no longer lists it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-area-is-gone
operations:
  - call:
      surface: web
      module: areas
      verb: areaGone
    body:
      area: $AREA_NAME
    assert:
      - expr: '.data.absent == true'
        check: a deleted area is gone from Areas
```
