---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} locks the \"{lock}\" again and takes \"{alert_device}\", \"{warning_device}\" and \"{favorite}\" off Security"
---

# Business Action: Put the Security page back

Locks the lock again, then removes the alerts and the favorite this scenario added (Delete on each row, Save). The Security page's settings are shared by every scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: security-clean-up-alerts
operations:
  - call:
      surface: web
      module: security
      verb: ensureLock
    body:
      lock: $LOCK
      state: Locked
    assert:
      - expr: '.data.matches == true'
        check: the lock is locked again
  - call:
      surface: web
      module: security
      verb: clearAlertsAndFavorite
    body:
      alert: $ALERT_DEVICE
      warning: $WARNING_DEVICE
      favorite: $FAVORITE
    assert:
      - expr: '.data.cleared == true'
        check: the alerts and the favorite are off the Security page
```
