---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{lock}\" should still be locked after a reload, and listed as locked in the Security activity"
---

# Verification: The door stays locked, and the Security page says so

After a reload the Security dashboard reads Locked for the door, and its own
Activity card (added in 2026.5) lists the lock as the newest event for it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-door-stays-locked
operations:
  - call:
      surface: web
      module: dashboards
      verb: securityAfterReload
    body:
      lock: $LOCK
    assert:
      - expr: '.data.state == "Locked"'
        check: the door is still locked after a reload, so the lock reached Home Assistant
      - expr: '.data.newestIsLocked == true'
        check: the Security page's activity shows the door being locked
```
