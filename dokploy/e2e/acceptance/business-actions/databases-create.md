---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} creates a \"{engine}\" database named \"{service}\" in \"{environment}\""
---

# Business Action: Create a database

The project's page: Create Service, Database, the engine, a name, Dokploy's
own password generator (and the root password's, for MySQL and MariaDB),
Create. Every other field keeps its default. The name gets a run-unique
suffix.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: databases-create
operations:
  - call:
      surface: web
      module: databases
      verb: create
    body:
      database: $SERVICE
      kind: $ENGINE
      environment: $ENVIRONMENT
    assert:
      - expr: '.data.created == true'
        check: the new database shows in the project
```
