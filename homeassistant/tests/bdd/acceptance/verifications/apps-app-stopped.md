---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the app \"{app}\" stopped"
---

# Verification: The app is stopped

The app's page, read afresh, says it is stopped.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-stopped
operations:
  - call:
      surface: web
      module: apps
      verb: state
    body:
      app: $APP
    assert:
      - expr: '.data.state == "stopped"'
        check: the app is stopped
```
