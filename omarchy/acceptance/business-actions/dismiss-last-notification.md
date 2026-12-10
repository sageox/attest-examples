---
aliases:
  primary:
    - "{persona} dismisses the last notification"
---

# Dismiss the last notification

Ada presses the key Omarchy binds to "Dismiss last notification".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dismiss-last-notification
operations:
  - call: { surface: desktop, module: notifications, verb: dismiss }
    body:
      which: last notification
    assert:
      - expr: '.data.dismissed == 1'
        check: One card left the screen
```
