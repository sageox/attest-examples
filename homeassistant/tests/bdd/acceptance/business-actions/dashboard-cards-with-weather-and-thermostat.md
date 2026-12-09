---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a weather card for \"{weather}\" and a thermostat card for \"{thermostat}\""
---

# Business Action: A dashboard with a weather card and a thermostat card

Creates the dashboard and gives it the two cards through the Raw configuration editor.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-cards-with-weather-and-thermostat
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      cards:
        - $WEATHER
        - $THERMOSTAT
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds both cards
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
