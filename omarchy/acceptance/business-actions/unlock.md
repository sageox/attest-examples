---
aliases:
  primary:
    - "{persona} unlocks the screen with her password"
---

# Unlock the screen

Ada types her password on the lock screen and presses Enter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: unlock
operations:
  - call: { surface: desktop, module: lock, verb: unlock }
    assert:
      - expr: '.data.locked == false'
        check: Omarchy no longer reports the session as locked
```
