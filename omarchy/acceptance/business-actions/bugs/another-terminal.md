---
aliases:
  primary:
    - "{persona} presses the Terminal key again"
---

# Press the Terminal key again

With the terminal focused, Ada presses Omarchy's Terminal key once more.
Omarchy opens the new terminal in the focused terminal's folder.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-another-terminal
operations:
  - call: { surface: desktop, module: bug-desktop, verb: openAnotherTerminal }
    assert:
      - expr: '.data.pressed == true'
        check: Ada pressed the key
```
