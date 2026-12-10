---
aliases:
  primary:
    - "{persona} pops the window out"
---

# Pop the window out

Ada presses the key Omarchy binds to "Pop window out (float & pin)".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-pop-out
operations:
  - call: { surface: desktop, module: bug-desktop, verb: popOut }
    assert:
      - expr: '.data.pressed == true'
        check: Ada pressed the key
```
