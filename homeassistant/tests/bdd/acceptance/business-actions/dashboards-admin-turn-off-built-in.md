---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the built-in dashboards \"{first}\", \"{second}\", \"{third}\" and \"{fourth}\" back off"
---

# Business Action: Turn built-in dashboards back off

Puts the sidebar back the way it was: "Add to sidebar" off for each built-in dashboard. The sidebar is shared by every scenario on the instance.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-turn-off-built-in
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
      show: false
    assert:
      - expr: '.data.done == true'
        check: each dashboard was taken out of the sidebar
```
