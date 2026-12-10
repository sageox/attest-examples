---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the app \"{app}\" in the sidebar"
---

# Business Action: Show an app in the sidebar

The app's page, Show in sidebar on; passes once the sidebar lists it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-show-the-app-in-the-sidebar
operations:
  - call:
      surface: web
      module: apps
      verb: showInSidebar
    body:
      app: $APP
    assert:
      - expr: '.data.shown == true'
        check: the sidebar lists the app
```
