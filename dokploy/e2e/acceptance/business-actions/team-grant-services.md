---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} gives Casey access to \"{service}\" in \"{project}\", but not to \"{withheld}\""
---

# Business Action: Give Casey one service of a project and withhold another

Users, Casey's row, Add Permissions: tick the service (which ticks its
environment and project), untick the withheld one, Update. Jordan also reads
the withheld service's id from its card link and hands it to later steps:
Casey has no screen that shows it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-grant-services
operations:
  - call:
      surface: web
      module: team
      verb: grantServices
    body:
      project: $PROJECT
      service: $SERVICE
      withheld: $WITHHELD
    assert:
      - expr: '.data.saved == true'
        check: Dokploy saved Casey's permissions
    exports:
      WITHHELD_SERVICE_TYPE: .data.withheldType
      WITHHELD_SERVICE_ID: .data.withheldId
```
