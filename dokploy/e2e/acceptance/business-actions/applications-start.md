---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts \"{service}\""
---

# Business Action: Start the app

General tab: Start, Confirm. Start runs the last build again; it does not
rebuild.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-start
operations:
  - call:
      surface: web
      module: applications
      verb: start
    body:
      service: $SERVICE
    assert:
      - expr: '.data.swapped == true'
        check: Stop is offered in place of Start
```
