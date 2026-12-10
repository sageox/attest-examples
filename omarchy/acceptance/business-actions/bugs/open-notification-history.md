---
aliases:
  primary:
    - "{persona} opens the notification history"
    - "{persona} opens the notification history again"
---

# Open the notification history

Ada presses the key Omarchy binds to "Open notification history", which puts
her last few notifications back on screen.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-open-notification-history
operations:
  - call: { surface: desktop, module: notifications, verb: openHistory }
    assert:
      - expr: '.data.added != 0'
        check: The history put notifications on screen
```
