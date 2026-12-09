---
doc-audience: human
status: validated
aliases:
  verification:
    - "the PIN code of \"{user}\" should no longer be listed for the lock \"{lock}\""
---

# Verification: The user's PIN code is gone from the lock

No user on the lock carries that PIN code: the deleted user took it with them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-lock-pin-gone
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
        check: the user's PIN code is no longer listed for the lock
```
