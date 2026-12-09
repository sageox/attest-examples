---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the Model Context Protocol server"
---

# Business Action: Turn off the Model Context Protocol server

The card's menu, Disable, then Disable in the confirmation, which removes the
server again: Home Assistant is left the way the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: ai-turn-off-mcp
operations:
  - call:
      surface: web
      module: ai
      verb: turnOffMcp
    assert:
      - expr: '.data.off == true'
        check: the Model Context Protocol server is off again
```
