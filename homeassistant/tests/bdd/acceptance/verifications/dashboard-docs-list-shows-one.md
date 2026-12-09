---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the light \"{light}\" in the list \"{list}\""
---

# Verification: dashboard-docs-list-shows-one

The Entity filter card is drawn with exactly one row, for that light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-list-shows-one
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: listShows
    body:
      list: $LIST
      lights: $LIGHT
    assert:
      - expr: '.data.matches == true'
        check: the list shows just the light that is on
```
