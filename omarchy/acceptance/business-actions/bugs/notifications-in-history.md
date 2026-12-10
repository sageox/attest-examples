---
aliases:
  fast:
    - "{persona} has two notifications in her notification history"
---

# Two notifications are in the history

Two apps have notified Ada and both cards have timed out, which is how a
notification gets into the history. Nothing is on screen.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-notifications-in-history
operations:
  - call: { surface: desktop, module: notifications, verb: arrive }
    body:
      stay: false
    assert:
      - expr: '.data.arrived == 2'
        check: Two cards arrived
      - expr: '.data.showing == 0'
        check: Both have timed out
```
