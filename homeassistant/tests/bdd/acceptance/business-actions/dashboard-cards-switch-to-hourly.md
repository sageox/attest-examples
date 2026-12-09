---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches to the hourly forecast"
---

# Business Action: Switch to the hourly forecast

The Hourly tab in the weather details.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-switch-to-hourly
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: chooseHourly
    assert:
      - expr: '.data.chosen == true'
        check: the Hourly tab could be chosen
```
