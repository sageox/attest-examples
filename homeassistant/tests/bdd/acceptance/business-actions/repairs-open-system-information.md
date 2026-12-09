---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the system information"
---

# Business Action: Open the system information

Settings > System > Repairs, menu > System information.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-open-system-information
operations:
  - call:
      surface: web
      module: repairs
      verb: openSystemInformation
    assert:
      - expr: '.data.opened == true'
        check: the system information opened
```
