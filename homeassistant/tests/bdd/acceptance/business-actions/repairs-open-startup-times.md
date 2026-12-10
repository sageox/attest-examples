---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the integration startup times"
---

# Business Action: Open the integration startup times

Settings > System > Repairs, menu > Integration startup times.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-open-startup-times
operations:
  - call:
      surface: web
      module: repairs
      verb: openStartupTimes
    assert:
      - expr: '.data.opened == true'
        check: the startup times opened
```
