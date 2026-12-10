---
aliases:
  primary:
    - "{persona} dismisses all notifications"
---

# Dismiss all notifications

Ada presses the key Omarchy binds to "Dismiss all notifications".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dismiss-all-notifications
operations:
  - call: { surface: desktop, module: notifications, verb: dismiss }
    body:
      which: all notifications
    assert:
      - expr: '.data.dismissed != 0'
        check: Cards left the screen
```
