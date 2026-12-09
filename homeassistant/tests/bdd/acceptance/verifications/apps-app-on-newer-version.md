---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the app \"{app}\" on its newer version"
---

# Verification: The app is on its newer version

The app's page shows the version the author published as its current version.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-on-newer-version
operations:
  - call:
      surface: web
      module: apps
      verb: onNewerVersion
    body:
      app: $APP
    assert:
      - expr: '.data.newer == true'
        check: the app runs the newer version
```
