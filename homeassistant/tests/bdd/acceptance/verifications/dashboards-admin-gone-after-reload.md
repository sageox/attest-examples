---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard \"{title}\" should still be gone after the reload"
---

# Verification: Still gone after a reload

Reads the list as the reload left it, without navigating again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-gone-after-reload
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: listed
    body:
      title: $TITLE
      fresh: false
    assert:
      - expr: '.data.listed == false'
        check: the deleted dashboard did not come back after a reload
```
