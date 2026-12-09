---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops the app \"{app}\""
---

# Business Action: Stop an app

The app's page, Stop.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-stop-the-app
operations:
  - call:
      surface: web
      module: apps
      verb: stop
    body:
      app: $APP
    assert:
      - expr: '.data.stopped == true'
        check: the app stopped
```
