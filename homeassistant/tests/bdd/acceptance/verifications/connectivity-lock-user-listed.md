---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the user \"{user}\" in the users of the lock \"{lock}\""
---

# Verification: The user is among the lock's users

The lock's Manage access dialog lists the user, with a PIN code.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-lock-user-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: lockUserListed
    body:
      lock: $LOCK
      user: $USER
    assert:
      - expr: '.data.listed == true'
        check: the user is listed for the lock
      - expr: '.data.pinListed == true'
        check: the user has a PIN code on the lock
```
