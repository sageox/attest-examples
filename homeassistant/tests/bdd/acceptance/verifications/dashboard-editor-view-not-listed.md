---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the view \"{view}\" among the views of the dashboard \"{title}\""
---

# Verification: The view is not listed

A fresh load of the dashboard does not show the view.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-view-not-listed
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: viewListed
    body:
      title: $TITLE
      view: $VIEW
    assert:
      - expr: '.data.listed == false'
        check: the deleted view is gone
```
