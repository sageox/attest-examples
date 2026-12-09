---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} presses \"{command}\" on the original remote of the infrared TV \"{tv}\""
---

# Business Action: Press a button on the TV's original remote

On the mock-hardware page: the remote's button, pointed at the blaster's receiver.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-press-remote
operations:
  - call:
      surface: web
      module: connectivity
      verb: pressRemote
    body:
      command: $COMMAND
      tv: $TV
    assert:
      - expr: '.data.heard == true'
        check: the receiver heard the remote while Home Assistant listened
```
