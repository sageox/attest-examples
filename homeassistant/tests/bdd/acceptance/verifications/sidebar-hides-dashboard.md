---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the dashboard \"{title}\" in the sidebar"
---

# Verification: The dashboard is not in the sidebar

After a fresh load, the sidebar does not list the dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-hides-dashboard
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $DASHBOARD_TITLE
    assert:
      - expr: '.data.noneShown == true'
        check: the dashboard is not in this person's sidebar
```
