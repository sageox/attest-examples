---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the ignored repairs"
---

# Business Action: Show the ignored repairs

Repairs menu > Show ignored repairs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-show-ignored
operations:
  - call:
      surface: web
      module: repairs
      verb: showIgnored
    assert:
      - expr: '.data.shown == true'
        check: ignored repairs are shown
```
