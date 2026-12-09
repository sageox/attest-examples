---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens \"{title}\" from the sidebar"
---

# Business Action: Open from the sidebar

Clicks the entry in the sidebar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-open-from-sidebar
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: openFromSidebar
    body:
      title: $TITLE
    assert:
      - expr: '.data.opened == true'
        check: the sidebar entry opened its page
```
