---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the repairs"
---

# Business Action: Open the repairs

Settings > System > Repairs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-open-the-repairs
operations:
  - call:
      surface: web
      module: repairs
      verb: openRepairs
    assert:
      - expr: '.data.opened == true'
        check: Repairs opened
```
