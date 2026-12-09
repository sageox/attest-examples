---
doc-audience: human
status: validated
aliases:
  fast:
    - "a newer version of the app \"{app}\" is available"
---

# Business Action: A newer version of the app is available

The app's author publishes the next version on the forge's release page; then
Apps > Check for updates, until the app's page offers the update.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: apps-newer-app-version-available
operations:
  - call:
      surface: web
      module: apps
      verb: newerVersionAvailable
    body:
      app: $APP
    assert:
      - expr: '.data.published == true'
        check: the app author published a new version
      - expr: '.data.available == true'
        check: Home Assistant offers the app's update
```
