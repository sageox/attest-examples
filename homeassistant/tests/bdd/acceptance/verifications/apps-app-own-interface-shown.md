---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the app's own interface inside Home Assistant"
---

# Verification: The app's own interface shows

Home Assistant shows the app's own page in its frame, loaded and not an error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-own-interface-shown
operations:
  - call:
      surface: web
      module: apps
      verb: ownInterfaceShown
    assert:
      - expr: '.data.shown == true'
        check: the app's own interface loaded inside Home Assistant
```
