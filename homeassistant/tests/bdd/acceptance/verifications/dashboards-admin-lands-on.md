---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the dashboard \"{title}\" when opening Home Assistant"
    - "the household member should land on the dashboard \"{title}\" when opening Home Assistant"
---

# Verification: Lands on the dashboard

Opens Home Assistant at its plain address, as a bookmark would, and reads which dashboard it opened on for whoever is signed in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-lands-on
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: landsOn
    body:
      title: $TITLE
    assert:
      - expr: '.data.landed == true'
        check: the person lands on the dashboard that should be theirs
```
