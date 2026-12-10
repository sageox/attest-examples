---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Energy dashboard"
---

# Business Action: Open the Energy dashboard

Opens the Energy dashboard's Electricity view on its default period, today, and waits for the totals.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-dashboard
operations:
  - call:
      surface: web
      module: energy
      verb: openDashboard
    body:
      period: today
    assert:
      - expr: '.data.opened == true'
        check: the Energy dashboard opened
```
