---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} finds \"{app}\" among the available apps"
---

# Business Action: Find an app in the store

Opens the app store and searches for the app by name, as a person does.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-find-an-app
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
