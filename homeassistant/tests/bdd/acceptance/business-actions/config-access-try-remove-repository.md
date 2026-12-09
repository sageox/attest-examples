---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} tries to remove the app repository \"{repository}\""
---

# Business Action: Try to remove an app repository

Apps > Repositories: rests the mouse on the repository's Remove control.
If Home Assistant offers it, it is pressed and confirmed; with an app from
the repository installed, Home Assistant greys it out instead.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-try-remove-repository
operations:
  - call:
      surface: web
      module: config-access
      verb: tryRemoveRepository
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.listed == true'
        check: "the repository is in the list to try"
```
