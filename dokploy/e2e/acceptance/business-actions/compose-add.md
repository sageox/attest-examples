---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds a Compose service \"{service}\" to \"{project}\""
---

# Business Action: Add a compose service to a project

The project's page: Create Service, Compose, a name, Create. The type stays
Docker Compose. The name gets a run-unique suffix (ready instances keep earlier
runs' services); later steps keep calling it by the name the feature uses.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: compose-add
operations:
  - call:
      surface: web
      module: compose
      verb: add
    body:
      service: $SERVICE
      project: $PROJECT
      type: docker-compose
    assert:
      - expr: '.data.created == true'
        check: the new compose shows in the project
```
