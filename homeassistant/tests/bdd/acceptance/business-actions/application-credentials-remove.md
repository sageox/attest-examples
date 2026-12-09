---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the application credentials \"{name}\""
---

# Business Action: Remove application credentials

Their row's menu > Delete, then the confirmation.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: application-credentials-remove
operations:
  - call:
      surface: web
      module: application-credentials
      verb: remove
    body:
      name: $NAME
    assert:
      - expr: '.data.removed == true'
        check: the credentials were removed
```
