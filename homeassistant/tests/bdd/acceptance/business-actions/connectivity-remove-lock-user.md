---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the user \"{user}\" from the lock \"{lock}\""
---

# Business Action: Remove a user from a lock

Manage access > the user's delete button > Delete.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-remove-lock-user
operations:
  - call:
      surface: web
      module: connectivity
      verb: removeLockUser
    body:
      lock: $LOCK
      user: $USER
    assert:
      - expr: '.data.removed == true'
        check: the user is gone from the lock's users
```
