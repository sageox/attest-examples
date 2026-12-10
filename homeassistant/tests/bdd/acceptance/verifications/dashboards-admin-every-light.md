---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see every light of the home on the dashboard \"{title}\""
---

# Verification: Every light is on the dashboard

Compares the lights Home Assistant reports with the names drawn on the dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-every-light
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: showsEveryLight
    body:
      title: $TITLE
    assert:
      - expr: '.data.all == true'
        check: the ready-made dashboard shows every light of the home
```
