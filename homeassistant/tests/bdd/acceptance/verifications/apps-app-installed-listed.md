---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{app}\" among the installed apps"
---

# Verification: The app is installed

Settings > Apps lists the app after a fresh load.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-installed-listed
operations:
  - call:
      surface: web
      module: apps
      verb: installedListed
    body:
      app: $APP
    assert:
      - expr: '.data.listed == true'
        check: the app is among the installed apps
```
