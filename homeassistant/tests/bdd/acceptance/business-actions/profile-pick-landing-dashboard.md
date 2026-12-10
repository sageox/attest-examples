---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the dashboard \"{dashboard}\" as the one they land on"
---

# Business Action: Pick the dashboard they land on

Profile > Preferences > Dashboard: the household dashboard created earlier in the scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-pick-landing-dashboard
operations:
  - call:
      surface: web
      module: profile
      verb: pickLandingDashboard
    body:
      dashboard: $DASHBOARD_TITLE
    assert:
      - expr: '.data.picked == true'
        check: the dashboard is chosen
```
