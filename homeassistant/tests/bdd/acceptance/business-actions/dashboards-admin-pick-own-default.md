---
doc-audience: human
status: validated
aliases:
  primary:
    - "the household member picks the dashboard \"{title}\" as their own default in their profile"
---

# Business Action: Pick their own default dashboard

Profile > Appearance: chooses the dashboard in the Dashboard setting, which is kept with the account of whoever is signed in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-pick-own-default
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: pickOwnDefault
    body:
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the profile shows the chosen dashboard
```
