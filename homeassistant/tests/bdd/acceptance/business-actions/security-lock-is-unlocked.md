---
doc-audience: human
status: validated
aliases:
  primary:
    - "the \"{lock}\" lock is unlocked"
---

# Business Action: The lock is unlocked elsewhere

The lock is unlocked away from the Security dashboard: from its own details,
opened through Settings > Entities. A later step reads what Security shows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: security-lock-is-unlocked
operations:
  - call:
      surface: web
      module: security
      verb: unlockElsewhere
    body:
      lock: $LOCK
    assert:
      - expr: '.data.unlocked == true'
        check: Home Assistant reports the lock unlocked
```
