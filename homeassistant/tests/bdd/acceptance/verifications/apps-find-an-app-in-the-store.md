---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find \"{app}\" among the available apps"
---

# Verification: The app is in the store

Searching the app store for the app shows its card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-find-an-app-in-the-store
operations:
  - call:
      surface: web
      module: apps
      verb: find
    body:
      app: $APP
    assert:
      - expr: '.data.found == true'
        check: the store offers the app
```
