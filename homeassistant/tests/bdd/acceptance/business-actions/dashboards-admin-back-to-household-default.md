---
doc-audience: human
status: validated
aliases:
  primary:
    - "the household member goes back to the household's default dashboard in their profile"
---

# Business Action: Go back to the household's default dashboard

Profile > Appearance: chooses "Auto (use system settings)" in the Dashboard setting.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-back-to-household-default
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: pickOwnDefault
    body:
      title: Auto
    assert:
      - expr: '.data.shown == true'
        check: the profile follows the household default again
```
