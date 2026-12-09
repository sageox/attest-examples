---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deactivates the user \"{user_name}\""
---

# Business Action: Deactivate a user

Opens the user, turns Active off, and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-deactivate
operations:
  - call:
      surface: web
      module: users
      verb: deactivate
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.saved == true'
        check: the change was saved
```
