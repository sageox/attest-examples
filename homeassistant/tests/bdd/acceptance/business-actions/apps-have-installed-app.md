---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has installed the app \"{app}\""
---

# Business Action: Have an app installed

Installs the app if it is not installed yet (from the forge for "Example
app"), and stops it if it runs, so the scenario starts from an installed,
stopped app.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: apps-have-installed-app
operations:
  - call:
      surface: web
      module: apps
      verb: haveInstalled
    body:
      app: $APP
    assert:
      - expr: '.data.installed == true'
        check: the app is installed
      - expr: '.data.stopped == true'
        check: the app starts out stopped
```
