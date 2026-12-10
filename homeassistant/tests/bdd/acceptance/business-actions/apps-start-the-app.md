---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts the app \"{app}\""
---

# Business Action: Start an app

The app's page, Start.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-start-the-app
operations:
  - call:
      surface: web
      module: apps
      verb: start
    body:
      app: $APP
    assert:
      - expr: '.data.started == true'
        check: the app started
```
