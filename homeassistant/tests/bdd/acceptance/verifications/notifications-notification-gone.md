---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the notification \"{title}\" in the notifications"
    - "{persona} should still not see the notification \"{title}\" in the notifications after the reload"
---

# Verification: The notification is gone

The notifications no longer list it (opened again first if a reload closed them).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: notifications-notification-gone
operations:
  - call:
      surface: web
      module: notifications
      verb: listed
    body:
      title: $TITLE
      expect: "absent"
    assert:
      - expr: '.data.open == true'
        check: the notifications are open
      - expr: '.data.listed == false'
        check: the notification is no longer listed
```
