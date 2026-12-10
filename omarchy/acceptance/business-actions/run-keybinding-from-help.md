---
aliases:
  primary:
    - "{persona} runs \"{binding}\" from the keybindings help"
---

# Run a binding from the keybindings help

Ada opens the keybindings help, searches it for a binding by its
description and presses Enter on the result, which runs that binding.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: run-keybinding-from-help
operations:
  - call: { surface: desktop, module: keybindings, verb: runFromHelp }
    body:
      binding: $BINDING
    assert:
      - expr: '.data.searched == $BINDING'
        check: Ada searched the help for the binding and ran the first result
      - expr: '.data.captured == true'
        check: A screenshot of the search result was kept
```
