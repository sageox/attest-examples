---
doc-audience: human
status: validated
aliases:
  fast:
    - "the app \"{app}\" is not installed yet"
---

# Business Action: The app is not installed

Uninstalls the app through its page if an earlier run left it installed, so
the scenario installs it itself.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: apps-app-not-installed
operations:
  - call:
      surface: web
      module: apps
      verb: notInstalled
    body:
      app: $APP
    assert:
      - expr: '.data.notInstalled == true'
        check: the app is not installed before the scenario installs it
```
