---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds a Compose service \"{service}\" of type \"{type}\" to \"{project}\""
---

# Business Action: Add a compose service of a given type

As adding a compose service, choosing the Compose Type ("Docker Compose" or
"Stack") in the create dialog.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: compose-add-typed
operations:
  - call:
      surface: web
      module: compose
      verb: add
    body:
      service: $SERVICE
      project: $PROJECT
      type: $TYPE
    assert:
      - expr: '.data.created == true'
        check: the new compose shows in the project
```
