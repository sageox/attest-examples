---
aliases:
  verification:
    - "{persona} is back at her desktop"
---

# Ada is back at her desktop

The session is not locked, the bar is up, and the window Ada had open before
locking is still there.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: desktop-unlocked
operations:
  - call: { surface: desktop, module: lock, verb: unlocked }
    assert:
      - expr: '.data.locked == false'
        check: The session is not locked
      - expr: '.data.barUp == true'
        check: The Omarchy bar is on screen
      - expr: '.data.windows == 1'
        check: Her window is still open
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
