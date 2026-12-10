---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has application credentials named \"{name}\" for the service \"{service}\" that no integration uses"
---

# Business Action: Unused application credentials

Adds them as in "adds application credentials named ...": new, so no integration uses them.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: application-credentials-unused
operations:
  - call:
      surface: web
      module: application-credentials
      verb: add
    body:
      name: $NAME
      service: $SERVICE
    assert:
      - expr: '.data.added == true'
        check: the credentials exist and no integration uses them
```
