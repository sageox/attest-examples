---
aliases:
  primary:
    - "{persona} toggles the top bar"
---

# Toggle the top bar

Ada presses the keybinding that hides the top bar, or shows it again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: toggle-top-bar
operations:
  - call: { surface: desktop, module: top-bar, verb: toggle }
    assert:
      - expr: '.data.moved == true'
        check: The bar moved
```
