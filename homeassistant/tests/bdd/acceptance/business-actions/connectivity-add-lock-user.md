---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a user named \"{user}\" with a PIN code to the lock \"{lock}\""
---

# Business Action: Add a user with a PIN code to a lock

The lock's page > Manage access > Add user. The PIN code is made up per run and
masked in every output.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-add-lock-user
operations:
  - call:
      surface: web
      module: connectivity
      verb: addLockUser
    body:
      lock: $LOCK
      user: $USER
    assert:
      - expr: '.data.added == true'
        check: the lock accepted the user
```
