---
aliases:
  primary:
    - "{persona} minimizes the window to the dock"
---

# Minimize the window to the dock

Ada presses the key Omarchy binds to "Minimize window to the dock".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-minimize
operations:
  - call: { surface: desktop, module: bug-desktop, verb: minimize }
    assert:
      - expr: '.data.pressed == true'
        check: Ada pressed the key
```
