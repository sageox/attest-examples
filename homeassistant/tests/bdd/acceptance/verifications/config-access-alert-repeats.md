---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should get the notification \"{message}\" again and again"
---

# Verification: The alert repeats

The sidebar's notifications collect one more "Garage door is open" every
repeat: three new ones (the first and two repeats) within a few repeat
periods.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-alert-repeats
operations:
  - call:
      surface: web
      module: config-access
      verb: alertNotificationsRepeat
    body:
      atLeast: "3"
    assert:
      - expr: '.data.repeated == true'
        check: the alert notified again and again while the door was open
```
