---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes an option of the app \"{app}\" and restarts it"
---

# Business Action: Change an option and restart

Configuration tab: flips the app's yes/no option, saves, and accepts Home
Assistant's offer to restart the app.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-change-an-app-option-and-restart
operations:
  - call:
      surface: web
      module: apps
      verb: changeOptionAndRestart
    body:
      app: $APP
    assert:
      - expr: '.data.saved == true'
        check: the changed option saved
      - expr: '.data.restarted == true'
        check: the app restarted to apply it
```
