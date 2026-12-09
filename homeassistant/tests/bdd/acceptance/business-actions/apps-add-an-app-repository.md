---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the app repository \"{repository}\""
---

# Business Action: Add an app repository

Apps > Repositories > Add, with the address of this run's repository on the
suite's app forge.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-add-an-app-repository
operations:
  - call:
      surface: web
      module: apps
      verb: addRepository
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.added == true'
        check: Home Assistant added the repository
```
