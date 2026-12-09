---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the dashboard \"{title}\" in the sidebar"
---

# Verification: The dashboard is in the sidebar

After a fresh load, the sidebar lists the dashboard (by the name its owner gave it in this scenario, handed over by the step that made it).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-shows-dashboard
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $DASHBOARD_TITLE
    assert:
      - expr: '.data.allShown == true'
        check: the dashboard is in this person's sidebar
```
