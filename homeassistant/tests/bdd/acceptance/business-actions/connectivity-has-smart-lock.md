---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a smart lock named \"{lock}\""
---

# Business Action: The home has a smart lock

The home's mock Z-Wave network as on its first day, with its lock and no users.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-has-smart-lock
operations:
  - call:
      surface: web
      module: connectivity
      verb: smartLock
    body:
      lock: $LOCK
    assert:
      - expr: '.data.freshHome == true'
        check: the lock starts with no users
      - expr: '.data.present == true'
        check: Home Assistant has the lock
```
