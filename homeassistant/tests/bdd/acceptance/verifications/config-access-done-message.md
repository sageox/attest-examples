---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should get the notification \"{message}\""
---

# Verification: The done message arrives

Once the toggle is off, the alert sends its done message to the
notifications (it does only because a first message went out).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-done-message
operations:
  - call:
      surface: web
      module: config-access
      verb: doneNotificationShown
    assert:
      - expr: '.data.shown == true'
        check: the closed message arrived
```
