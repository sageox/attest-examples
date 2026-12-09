---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Energy dashboard for yesterday, a day with both grid use and solar production"
    - "{persona} opens the Energy dashboard for yesterday"
---

# Business Action: Open the Energy dashboard on yesterday

Opens the Energy dashboard, then the period picker's Yesterday. Yesterday is a whole seeded day: grid use every hour, solar production around noon.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-dashboard-yesterday
operations:
  - call:
      surface: web
      module: energy
      verb: openDashboard
    body:
      period: yesterday
    assert:
      - expr: '.data.opened == true'
        check: the Energy dashboard shows yesterday
```
