---
aliases:
  verification:
    - "{persona} sees {count} notification"
    - "{persona} sees {count} notifications"
---

# So many notifications are on screen

Omarchy's notification service reports that many cards on screen.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: notifications-showing
operations:
  - call: { surface: desktop, module: notifications, verb: showing }
    assert:
      - expr: '.data.showing == $COUNT'
        check: Expected that many notifications on screen
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
