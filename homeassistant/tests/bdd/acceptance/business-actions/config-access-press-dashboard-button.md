---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} presses \"{button}\" on the reload dashboard"
---

# Business Action: Press a button on the reload dashboard

Opens the scenario's dashboard and presses the button card that shows the
name. Any message Home Assistant pops up right after is noted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-press-dashboard-button
operations:
  - call:
      surface: web
      module: config-access
      verb: pressDashboardButton
    body:
      path: $RELOAD_DASHBOARD_PATH
      button: $BUTTON
    assert:
      - expr: '.data.pressed == true'
        check: the button was pressed
```
