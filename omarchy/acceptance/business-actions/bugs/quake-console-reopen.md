---
aliases:
  primary:
    - "{persona} reopens the Quake console"
---

# Reopen the Quake console

Ada presses the Quake console shortcut again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-quake-console-reopen
operations:
  - call: { surface: desktop, module: quake, verb: open }
    assert:
      - expr: '.data.shown == true'
        check: The Quake console is visible again
```
