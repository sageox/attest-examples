---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} turns on \"{permission}\" for Casey"
---

# Business Action: Turn on a permission for Casey

Users, Casey's row, Add Permissions: the named switch on, Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-turn-on-permission
operations:
  - call:
      surface: web
      module: team
      verb: turnOn
    body:
      permission: $PERMISSION
    assert:
      - expr: '.data.saved == true'
        check: Dokploy saved Casey's permissions
```
