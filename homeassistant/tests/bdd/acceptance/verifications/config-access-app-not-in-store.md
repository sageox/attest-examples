---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should no longer find \"{app}\" among the available apps"
---

# Verification: The app left the store

The app store, searched for the app by name: the repository's apps left
the store with it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-app-not-in-store
operations:
  - call:
      surface: web
      module: config-access
      verb: appNotInStore
    body:
      app: $APP
    assert:
      - expr: '.data.storeShown == true'
        check: "the app store drew its apps"
      - expr: '.data.absent == true'
        check: "the removed repository's app is no longer offered"
```
