---
aliases:
  primary:
    - "{persona} locks the screen from the System menu"
---

# Lock the screen from the System menu

Ada opens the System menu with its keybinding and picks Lock.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: lock-from-system-menu
operations:
  - call: { surface: desktop, module: lock, verb: lockFromSystemMenu }
    assert:
      - expr: '.data.wasLocked == false'
        check: The screen was not locked before
      - expr: '.data.locked == true'
        check: Omarchy reports the session as locked
```
