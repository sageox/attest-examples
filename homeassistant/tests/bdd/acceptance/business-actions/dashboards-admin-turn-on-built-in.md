---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the built-in dashboards \"{first}\", \"{second}\", \"{third}\" and \"{fourth}\""
---

# Business Action: Turn on built-in dashboards

For each built-in dashboard: its settings in Settings > Dashboards, "Add to sidebar" on, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-turn-on-built-in
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: setSidebar
    body:
      titles:
        - $FIRST
        - $SECOND
        - $THIRD
        - $FOURTH
      show: true
    assert:
      - expr: '.data.done == true'
        check: each dashboard was set to show in the sidebar
```
