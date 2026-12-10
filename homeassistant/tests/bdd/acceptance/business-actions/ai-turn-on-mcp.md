---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the Model Context Protocol server"
---

# Business Action: Turn on the Model Context Protocol server

The Model Context Protocol card's Enable button. Passes once the card lists
the addresses an AI app can use. A server an earlier run left on is turned off
first, so this always proves turning it on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: ai-turn-on-mcp
operations:
  - call:
      surface: web
      module: ai
      verb: turnOnMcp
    assert:
      - expr: '.data.enabled == true'
        check: the Model Context Protocol server turned on
```
