---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{lock}\" is unlocked"
---

# Business Action: The door is unlocked

Makes sure the named lock starts the scenario unlocked, through its own
controls on the Security dashboard. The demo's Kitchen Door starts unlocked;
this only acts when an earlier run on the same instance left it locked.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboards-the-door-is-unlocked
operations:
  - call:
      surface: web
      module: dashboards
      verb: ensureUnlocked
    body:
      lock: $LOCK
    assert:
      - expr: '.data.unlocked == true'
        check: the door is unlocked before the owner locks it
```
