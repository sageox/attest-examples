---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the view \"{view}\" among the views of the dashboard \"{title}\""
---

# Verification: The view is listed

A fresh load of the dashboard shows the view among its tabs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-view-listed
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: viewListed
    body:
      title: $TITLE
      view: $VIEW
    assert:
      - expr: '.data.listed == true'
        check: the view is among the dashboard's views
```
