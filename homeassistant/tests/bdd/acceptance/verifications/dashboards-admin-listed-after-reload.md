---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard \"{title}\" should still be in the list of dashboards after the reload"
---

# Verification: Still listed after a reload

Reads the list as the reload left it, without navigating again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-listed-after-reload
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: listed
    body:
      title: $TITLE
      fresh: false
    assert:
      - expr: '.data.listed == true'
        check: the dashboard survived a reload of the list
```
