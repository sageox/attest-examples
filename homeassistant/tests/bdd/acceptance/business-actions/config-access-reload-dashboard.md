---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} has a dashboard \"{dashboard}\" with a button that reloads all configuration and a button that asks an automation to do it"
---

# Business Action: A dashboard with the reload buttons

A new dashboard (Settings > Dashboards, with a per-run tag) filled in
through the Raw configuration editor: a button card that performs "Reload all
configuration", and one that presses the "Reload request" button an
automation in configuration.yaml listens to. New dashboards are visible to
everyone in the household; its address is exported for them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-reload-dashboard
operations:
  - call:
      surface: web
      module: config-access
      verb: reloadDashboard
    body:
      dashboard: $DASHBOARD
    assert:
      - expr: '.data.made == true'
        check: the dashboard shows the reload buttons
    exports:
      RELOAD_DASHBOARD_PATH: .data.path
```
