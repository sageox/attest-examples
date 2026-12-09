---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} uninstalls the app \"{app}\""
---

# Business Action: Uninstall an app

The app's page > its menu > Uninstall, confirmed; done once Home Assistant
no longer lists it as installed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-uninstall-app
operations:
  - call:
      surface: web
      module: apps
      verb: notInstalled
    body:
      app: $APP
    assert:
      - expr: '.data.notInstalled == true'
        check: "the app is no longer installed"
```
