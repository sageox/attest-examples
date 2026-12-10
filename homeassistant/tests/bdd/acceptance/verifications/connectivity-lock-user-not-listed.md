---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the user \"{user}\" in the users of the lock \"{lock}\""
---

# Verification: The user is no longer among the lock's users

The lock's Manage access dialog no longer lists the user.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-lock-user-not-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: lockUserListed
    body:
      lock: $LOCK
      user: $USER
      expect: absent
    assert:
      - expr: '.data.gone == true'
        check: the user is no longer listed for the lock
```
