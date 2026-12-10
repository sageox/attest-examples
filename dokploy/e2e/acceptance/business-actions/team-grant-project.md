---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} gives Casey access to the project \"{project}\", without \"{permission}\""
---

# Business Action: Give Casey a project without one permission

Users, Casey's row, Add Permissions: tick the project's default environment
(which ticks the project), turn the named permission off, Update. Ready
instances keep earlier runs' permissions, so the switch is set, never toggled.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-grant-project
operations:
  - call:
      surface: web
      module: team
      verb: grantProject
    body:
      project: $PROJECT
      without: $PERMISSION
    assert:
      - expr: '.data.saved == true'
        check: Dokploy saved Casey's permissions
```
