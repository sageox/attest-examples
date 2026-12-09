---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the notification \"{title}\" in the notifications"
---

# Verification: The notification is listed

The notifications list the one this scenario raised.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: notifications-notification-listed
operations:
  - call:
      surface: web
      module: notifications
      verb: listed
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == true'
        check: the notification is listed
```
