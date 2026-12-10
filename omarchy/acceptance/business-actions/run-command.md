---
aliases:
  primary:
    - "{persona} runs \"{command}\" in the terminal"
---

# Run a command in the terminal

Ada types the command at the prompt of the focused terminal and presses
Enter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: run-command
operations:
  - call: { surface: desktop, module: terminal, verb: run }
    body:
      command: $COMMAND
    assert:
      - expr: '.data.typed == $COMMAND'
        check: Ada typed the command and pressed Enter
      - expr: '.data.captured == true'
        check: A screenshot of the terminal was kept
```
