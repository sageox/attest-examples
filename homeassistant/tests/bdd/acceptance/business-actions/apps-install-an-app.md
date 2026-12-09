---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} installs \"{app}\""
---

# Business Action: Install an app

From the store: the app's card, then Install; passes once the app's page
offers Start.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-install-an-app
operations:
  - call:
      surface: web
      module: apps
      verb: install
    body:
      app: $APP
    assert:
      - expr: '.data.installed == true'
        check: the app installed
```
