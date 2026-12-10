---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Energy dashboard overview for today"
---

# Business Action: The Energy overview, today

The Energy dashboard's overview, on its default period: today.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-overview
operations:
  - call:
      surface: web
      module: energy
      verb: openOverview
    assert:
      - expr: '.data.opened == true'
        check: the Energy overview opened
```
