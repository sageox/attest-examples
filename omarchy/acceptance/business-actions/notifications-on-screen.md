---
aliases:
  fast:
    - "{persona} has two notifications on screen"
---

# Two notifications are on screen

Two apps have notified Ada, and both cards are on screen at the top right.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: notifications-on-screen
operations:
  - call: { surface: desktop, module: notifications, verb: arrive }
    body:
      stay: true
    assert:
      - expr: '.data.arrived == 2'
        check: Two cards arrived
      - expr: '.data.showing == 2'
        check: They are the only cards on screen
```
