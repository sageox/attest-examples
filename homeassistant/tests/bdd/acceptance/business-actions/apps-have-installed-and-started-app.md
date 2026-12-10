---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has installed and started the app \"{app}\""
---

# Business Action: Have an app installed and running

Installs the app if needed and starts it if it is stopped.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: apps-have-installed-and-started-app
operations:
  - call:
      surface: web
      module: apps
      verb: haveInstalledAndStarted
    body:
      app: $APP
    assert:
      - expr: '.data.installed == true'
        check: the app is installed
      - expr: '.data.started == true'
        check: the app is running
```
