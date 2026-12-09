---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the section heading \"{heading}\" on the view \"{view}\""
---

# Verification: The section heading is on the view

A fresh load of the dashboard shows the heading on that view.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-heading-on-view
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: headingOnView
    body:
      view: $VIEW
      heading: $HEADING
    assert:
      - expr: '.data.shown == true'
        check: the renamed heading was saved on the view
```
