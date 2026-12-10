---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops \"{service}\""
---

# Business Action: Stop the app

General tab: Stop, Confirm. Dokploy scales the service to zero and offers Start
in its place.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-stop
operations:
  - call:
      surface: web
      module: applications
      verb: stop
    body:
      service: $SERVICE
    assert:
      - expr: '.data.swapped == true'
        check: Start is offered in place of Stop
```
