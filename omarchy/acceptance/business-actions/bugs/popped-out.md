---
aliases:
  fast:
    - "{persona} has popped the window out"
---

# The window is popped out

Ada has pressed the key Omarchy binds to "Pop window out (float & pin)", and
the window is floating and pinned. The check matters to the scenario that
follows: without it, a key that did nothing would leave a tiled window, and
the next step would be acting on the wrong case.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-popped-out
operations:
  - call: { surface: desktop, module: bug-desktop, verb: popOut }
    assert:
      - expr: '.data.window == "pinned pop-out"'
        check: The window is floating and pinned
```
