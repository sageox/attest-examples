---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} removes the app repository \"{repository}\""
---

# Business Action: Remove an app repository

Apps > Repositories > the repository's Remove, confirmed ("Are you sure
you want to remove ...?"); done once its row leaves the list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-remove-repository
operations:
  - call:
      surface: web
      module: config-access
      verb: removeRepository
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.offered == true'
        check: "Home Assistant offered Remove now that none of its apps is installed"
      - expr: '.data.removed == true'
        check: "the repository left the list"
```
