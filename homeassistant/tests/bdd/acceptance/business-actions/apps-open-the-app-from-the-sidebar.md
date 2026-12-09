---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the app \"{app}\" from the sidebar"
---

# Business Action: Open an app from the sidebar

Chooses the app's entry in the sidebar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-open-the-app-from-the-sidebar
operations:
  - call:
      surface: web
      module: apps
      verb: openFromSidebar
    body:
      app: $APP
    assert:
      - expr: '.data.opened == true'
        check: the app's page opened from the sidebar
```
