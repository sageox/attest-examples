---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the app \"{app}\" running"
---

# Verification: The app is running

The app's page, read afresh, says it is running.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-running
operations:
  - call:
      surface: web
      module: apps
      verb: state
    body:
      app: $APP
    assert:
      - expr: '.data.state == "started"'
        check: the app runs
```
