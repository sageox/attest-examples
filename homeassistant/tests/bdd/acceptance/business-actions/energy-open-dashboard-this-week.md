---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Energy dashboard for this week"
---

# Business Action: Open the Energy dashboard on this week

Opens the Energy dashboard, then the period picker's This week.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-dashboard-this-week
operations:
  - call:
      surface: web
      module: energy
      verb: openDashboard
    body:
      period: this week
    assert:
      - expr: '.data.opened == true'
        check: the Energy dashboard shows this week
```
