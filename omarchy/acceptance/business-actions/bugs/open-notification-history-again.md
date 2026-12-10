---
aliases:
  primary:
    - "{persona} opens the notification history again"
---

# Open the notification history again

Ada presses "Open notification history" a second time, with the history
already on screen. Nothing is asserted here: whether the press leaves the
same notifications or adds copies is the question the Then step answers.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-open-notification-history-again
operations:
  - call: { surface: desktop, module: notifications, verb: openHistory }
```
