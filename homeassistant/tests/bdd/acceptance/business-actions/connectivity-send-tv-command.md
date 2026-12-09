---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sends the command \"{command}\" to the \"{tv}\""
---

# Business Action: Send a command to the TV

The TV's page: the command's Press button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-send-tv-command
operations:
  - call:
      surface: web
      module: connectivity
      verb: sendTvCommand
    body:
      command: $COMMAND
      tv: $TV
    assert:
      - expr: '.data.sent == true'
        check: the command was pressed
```
