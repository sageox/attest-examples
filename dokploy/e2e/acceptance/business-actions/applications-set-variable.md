---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the variable \"{name}\" to \"{value}\" on \"{service}\""
---

# Business Action: Set an environment variable on an application

Environment tab: reveal the variables, replace this one's line (keeping every
other line as it was), Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-set-variable
operations:
  - call:
      surface: web
      module: applications
      verb: setVariable
    body:
      service: $SERVICE
      name: $NAME
      value: $VALUE
    assert:
      - expr: '.data.saved == true'
        check: Dokploy confirmed the variables were saved
```
